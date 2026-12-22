/**
 * King keeper HTTP service (ARCHITECTURE §8.3, H1/H5).
 *   GET  /health
 *   GET  /rounds                -> rooms hosted by this keeper (summary)
 *   GET  /rounds/:id            -> { bots, signatures, status }
 *   POST /rooms {capacity, bots, pool} -> keeper hosts a round, seats bots on the LAST seats,
 *        waits for humans to fill the rest, then runs lock/delegate/permissions/start, ticks,
 *        bot play, settle. Humans join from the web app (wallet tx) and claim themselves.
 * Never logs session keys or plan contents.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { phaseName, roundPda } from "@king/sdk";
import { Keeper, log, type Bot } from "./lifecycle";
import { operator, pk, readDeployment } from "./env";

interface Room {
  roundId: number;
  capacity: number;
  bots: Bot[];
  pool: bigint;
  status: string;
  phase: string;
  seatsTaken: number;
  signatures: Record<string, string>;
  createdAt: number;
}

const dep = readDeployment();
const k = new Keeper(operator(), pk(dep.prizeMint));
const rooms = new Map<number, Room>();
const port = Number(process.env.KEEPER_HTTP_PORT ?? 8787);
const JOIN_TIMEOUT_MS = 10 * 60_000;

async function runRoom(room: Room) {
  const round = roundPda(room.roundId);
  try {
    room.status = "waiting-for-players";
    const t0 = Date.now();
    for (;;) {
      const r = await k.fetchBase(round);
      room.seatsTaken = r.seatCount;
      if (r.seatCount === r.capacity) break;
      if (Date.now() - t0 > JOIN_TIMEOUT_MS) throw new Error("join timeout");
      await new Promise((res) => setTimeout(res, 1500));
    }
    room.status = "delegating";
    await k.lockDelegateStart(room.roundId);
    room.status = "opening";
    await Promise.all(room.bots.map((b) => k.connectBot(b)));
    await Promise.all(room.bots.map((b) => k.botOpening(b, round, Math.random() < 0.5 ? 1 : -1)));
    room.status = "live";
    let lastPlanned = -1;
    const final = await k.runTicks(round, async (r) => {
      room.phase = phaseName(r.phase);
      if (room.phase !== "live" && room.phase !== "countdown") return;
      const w = Math.floor(r.mark / 3) * 3;
      if (w === lastPlanned) return;
      lastPlanned = w;
      await Promise.all(room.bots.map((b) => k.botPlan(b, round, r).catch(() => undefined)));
    });
    room.phase = phaseName(final.phase);
    room.status = "settling";
    room.signatures.commit = await k.settle(round, final.seatCount);
    room.status = "settled";
    room.phase = "settled";
    // Bots claim their own awards so the vault is fully paid out.
    for (const b of room.bots) {
      const s = (await k.fetchBase(round)).seats[b.seat]!;
      if (s.award.gtn(0)) room.signatures[`claim-bot-${b.seat}`] = await k.claim(b.wallet, round, b.seat).catch(() => "failed");
    }
  } catch (e) {
    room.status = `error: ${String(e).slice(0, 200)}`;
    log(`room ${room.roundId}`, room.status);
  }
}

async function createRoom(capacity: number, botCount: number, pool: bigint): Promise<Room> {
  if (capacity < 2 || capacity > 6) throw new Error("capacity must be 2..6");
  if (botCount < 0 || botCount >= capacity) throw new Error("bots must leave at least one human seat");
  const { roundId, sig } = await k.createRound(capacity, pool);
  const room: Room = { roundId, capacity, bots: [], pool, status: "seating-bots", phase: "open", seatsTaken: 0, signatures: { create: sig }, createdAt: Date.now() };
  rooms.set(roundId, room);
  const round = roundPda(roundId);
  for (let s = capacity - botCount; s < capacity; s++) room.bots.push(await k.addBot(round, s));
  room.seatsTaken = botCount;
  void runRoom(room);
  return room;
}

function json(res: ServerResponse, code: number, body: unknown) {
  res.writeHead(code, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET,POST,OPTIONS",
  });
  res.end(JSON.stringify(body, (_, v) => (typeof v === "bigint" ? v.toString() : v)));
}
async function body(req: IncomingMessage): Promise<any> {
  let s = "";
  for await (const c of req) s += c;
  return s ? JSON.parse(s) : {};
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://x");
    if (req.method === "OPTIONS") return json(res, 204, {});
    if (url.pathname === "/health") return json(res, 200, { ok: true, programId: dep.programId, mint: dep.prizeMint, rooms: rooms.size });
    if (url.pathname === "/rounds" && req.method === "GET") {
      return json(res, 200, [...rooms.values()].sort((a, b) => b.createdAt - a.createdAt).map((r) => ({
        roundId: String(r.roundId), phase: r.phase, capacity: r.capacity, seatsTaken: r.seatsTaken,
        botsSeated: r.bots.length, pool: r.pool, status: r.status,
      })));
    }
    const m = url.pathname.match(/^\/rounds\/(\d+)$/);
    if (m && req.method === "GET") {
      const r = rooms.get(Number(m[1]));
      return json(res, 200, { bots: r?.bots.map((b) => b.wallet.publicKey.toBase58()) ?? [], signatures: r?.signatures ?? {}, status: r?.status ?? "unknown" });
    }
    if (url.pathname === "/rooms" && req.method === "POST") {
      const b = await body(req);
      const capacity = Number(b.capacity ?? 4);
      const room = await createRoom(capacity, Number(b.bots ?? capacity - 1), BigInt(b.pool ?? 2_000_000));
      return json(res, 200, { roundId: String(room.roundId), signature: room.signatures.create });
    }
    json(res, 404, { error: "not found" });
  } catch (e) {
    json(res, 500, { error: String(e) });
  }
}).listen(port, () => log(`king keeper on :${port} · program ${dep.programId} · mint ${dep.prizeMint}`));
