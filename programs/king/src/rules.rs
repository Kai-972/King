//! Pure game rules, no Solana types. Must stay equivalent to `packages/engine`
//! and `packages/engine/reference/fixture_sim.py`, and pass
//! `packages/engine/fixtures/canonical-round.json` (see tests below).
//!
//! All functions are unit-agnostic: prices/deltas are plain integer ticks.

use crate::constants::{
    FEED_MAX_AGE_SECS, MARKS, MAX_SEATS, RAW_PER_TICK, TIME_POOL_PCT, WEIGHT_DENOM,
    WEIGHT_PER_MARK, WINDOW,
};

/// raw price with feed-list exponent -8 -> integer ticks of $0.0001, rounding half up.
pub fn normalize_price(raw: i64) -> Option<i64> {
    if raw <= 0 {
        return None;
    }
    raw.checked_add(RAW_PER_TICK / 2)?.checked_div(RAW_PER_TICK)
}

/// Oracle sample policy (key/owner/feed_id are checked by the caller).
pub fn sample_valid(price: i64, publish_time: i64, now: i64, last_publish_time: i64) -> bool {
    if price <= 0 {
        return false;
    }
    let Some(max_future) = now.checked_add(1) else {
        return false;
    };
    if publish_time > max_future {
        return false;
    }
    let Some(age) = now.checked_sub(publish_time) else {
        return false;
    };
    age <= FEED_MAX_AGE_SECS && publish_time >= last_publish_time
}

/// Public per-seat state the rules touch.
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct SeatState {
    pub side: i8,
    pub score: i64,
    pub weight: u32,
    pub bank_mark: u8,
    pub exit_gen: u16,
}

/// Private plan state the rules touch.
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct PlanState {
    pub next_boundary: u8,
    pub has_side: bool,
    pub next_side: i8,
    pub next_target: u8,
    pub armed_target: u8,
    pub armed_until: u8,
}

impl PlanState {
    pub fn clear_next(&mut self) {
        self.next_boundary = 0;
        self.has_side = false;
        self.next_side = 0;
        self.next_target = 0;
    }
}

#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct MarkOutcome {
    /// Bit i set = seat i banked at this mark.
    pub banked_mask: u8,
    /// m == MARKS: caller computes awards.
    pub final_mark: bool,
}

/// Competition ranks (1,1,3 style) by score, descending.
pub fn competition_ranks(scores: &[i64]) -> [u8; MAX_SEATS] {
    let mut ranks = [0u8; MAX_SEATS];
    for (i, s) in scores.iter().enumerate().take(MAX_SEATS) {
        let better = scores.iter().filter(|o| *o > s).count();
        ranks[i] = (better + 1) as u8;
    }
    ranks
}

/// Bank condition: my score > 0 and at most `target - 1` others have score >= mine.
pub fn bank_secured(scores: &[i64], me: usize, target: u8) -> bool {
    let Some(&mine) = scores.get(me) else {
        return false;
    };
    if mine <= 0 || target == 0 {
        return false;
    }
    let ahead = scores
        .iter()
        .enumerate()
        .filter(|(j, s)| *j != me && **s >= mine)
        .count();
    ahead < target as usize
}

/// One scored mark `m` (1..=MARKS) with price change `delta`, in the order of
/// fixture_sim.py: score, time weight, simultaneous banks, then (boundary only)
/// expire armed orders and apply queued plans. Returns None on overflow or bad input.
pub fn apply_mark(
    seats: &mut [SeatState],
    plans: &mut [PlanState],
    m: u8,
    delta: i64,
) -> Option<MarkOutcome> {
    let n = seats.len();
    if n == 0 || n > MAX_SEATS || plans.len() != n || m == 0 || m > MARKS {
        return None;
    }
    // 1. score
    for s in seats.iter_mut() {
        let pnl = (s.side as i64).checked_mul(delta)?;
        s.score = s.score.checked_add(pnl)?;
    }
    let mut scores = [0i64; MAX_SEATS];
    for (i, s) in seats.iter().enumerate() {
        scores[i] = s.score;
    }
    let scores = &scores[..n];
    // 2. time weight: tied leaders with exposure share WEIGHT_PER_MARK
    let top = *scores.iter().max()?;
    if top > 0 {
        let leaders = scores.iter().filter(|s| **s == top).count() as u32;
        let share = WEIGHT_PER_MARK.checked_div(leaders)?;
        for s in seats.iter_mut() {
            if s.score == top && s.side != 0 {
                s.weight = s.weight.checked_add(share)?;
            }
        }
    }
    // 3. armed rank orders fire simultaneously on this snapshot
    let mut out = MarkOutcome::default();
    for i in 0..n {
        let p = &mut plans[i];
        let s = &mut seats[i];
        if p.armed_target > 0
            && m <= p.armed_until
            && s.side != 0
            && bank_secured(scores, i, p.armed_target)
        {
            s.side = 0;
            s.bank_mark = m;
            s.exit_gen = s.exit_gen.checked_add(1)?;
            p.armed_target = 0;
            p.armed_until = 0;
            p.clear_next();
            out.banked_mask |= 1u8 << i;
        }
    }
    if m == MARKS {
        out.final_mark = true;
        return Some(out);
    }
    // 4. boundary: expire armed orders, apply queued plans
    if m % WINDOW == 0 {
        for i in 0..n {
            let p = &mut plans[i];
            let s = &mut seats[i];
            p.armed_target = 0;
            p.armed_until = 0;
            if p.next_boundary == m {
                if p.has_side {
                    s.side = p.next_side;
                }
                if p.next_target > 0 && s.side != 0 && !bank_secured(scores, i, p.next_target) {
                    p.armed_target = p.next_target;
                    p.armed_until = m.checked_add(WINDOW)?;
                }
                p.clear_next();
            }
        }
    }
    Some(out)
}

/// floor(pool * 30% * weight / (MARKS * WEIGHT_PER_MARK)) per seat.
pub fn time_rewards(pool: u64, weights: &[u32]) -> Option<[u64; MAX_SEATS]> {
    if weights.len() > MAX_SEATS {
        return None;
    }
    let mut out = [0u64; MAX_SEATS];
    for (i, w) in weights.iter().enumerate() {
        let v = (pool as u128)
            .checked_mul(TIME_POOL_PCT)?
            .checked_mul(*w as u128)?
            .checked_div(WEIGHT_DENOM)?;
        out[i] = u64::try_from(v).ok()?;
    }
    Some(out)
}

/// Awards: time rewards plus the finish pool split equally among the max-score
/// seats; any remainder goes one unit each to winners in ascending seat order.
/// Returns (awards, winners_mask). Σ awards == pool.
pub fn compute_awards(
    pool: u64,
    weights: &[u32],
    scores: &[i64],
) -> Option<([u64; MAX_SEATS], u8)> {
    let n = scores.len();
    if n == 0 || n > MAX_SEATS || weights.len() != n {
        return None;
    }
    let mut awards = time_rewards(pool, weights)?;
    let mut time_sum: u64 = 0;
    for a in awards.iter().take(n) {
        time_sum = time_sum.checked_add(*a)?;
    }
    let finish = pool.checked_sub(time_sum)?;
    let top = *scores.iter().max()?;
    let mut mask = 0u8;
    let mut winners: u64 = 0;
    for (i, s) in scores.iter().enumerate() {
        if *s == top {
            mask |= 1u8 << i;
            winners = winners.checked_add(1)?;
        }
    }
    let share = finish.checked_div(winners)?;
    let mut rem = finish.checked_rem(winners)?;
    for i in 0..n {
        if mask & (1u8 << i) != 0 {
            awards[i] = awards[i].checked_add(share)?;
            if rem > 0 {
                awards[i] = awards[i].checked_add(1)?;
                rem -= 1;
            }
        }
    }
    let mut total: u64 = 0;
    for a in awards.iter().take(n) {
        total = total.checked_add(*a)?;
    }
    if total != pool {
        return None;
    }
    Some((awards, mask))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::constants::LAST_EDIT_BOUNDARY;
    use serde_json::Value;

    #[test]
    fn normalizes_live_sample() {
        // Live devnet-tee sample on 2026-12-22: 5674401519 = $56.74401519
        assert_eq!(normalize_price(5_674_401_519), Some(567_440));
        assert_eq!(normalize_price(5_674_405_000), Some(567_441));
        assert_eq!(normalize_price(0), None);
        assert_eq!(normalize_price(-1), None);
    }

    #[test]
    fn sample_policy() {
        assert!(sample_valid(1, 100, 100, 0));
        assert!(sample_valid(1, 101, 100, 0));
        assert!(!sample_valid(1, 102, 100, 0));
        assert!(sample_valid(1, 97, 100, 0));
        assert!(!sample_valid(1, 96, 100, 0));
        assert!(!sample_valid(0, 100, 100, 0));
        assert!(!sample_valid(1, 99, 100, 100));
    }

    #[test]
    fn ranks_and_bank() {
        let r = competition_ranks(&[5, 5, 3, 7]);
        assert_eq!(&r[..4], &[2, 2, 4, 1]);
        assert!(bank_secured(&[1, 2, 3], 2, 1));
        assert!(!bank_secured(&[3, 2, 3], 2, 1)); // tie at top is not #1 secured
        assert!(bank_secured(&[3, 2, 3], 2, 2));
        assert!(!bank_secured(&[-1, -2, 0], 2, 1)); // needs profit
    }

    #[test]
    fn awards_remainder_and_sum() {
        let (a, mask) = compute_awards(10, &[0, 0, 0], &[1, 1, 1]).unwrap();
        assert_eq!(&a[..3], &[4, 3, 3]);
        assert_eq!(mask, 0b111);
    }

    fn side_of(c: char) -> i8 {
        match c {
            'L' => 1,
            'S' => -1,
            'F' => 0,
            _ => panic!("bad side letter"),
        }
    }

    #[test]
    fn canonical_fixture() {
        let fx: Value = serde_json::from_str(include_str!(
            "../../../packages/engine/fixtures/canonical-round.json"
        ))
        .unwrap();
        let pool: u64 = fx["pool"].as_str().unwrap().parse().unwrap();
        let names: Vec<String> = fx["seats"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_str().unwrap().to_string())
            .collect();
        let n = names.len();
        let me = fx["me"].as_u64().unwrap() as usize;
        let windows: Vec<Vec<i8>> = names
            .iter()
            .map(|nm| fx["windowSides"][nm].as_str().unwrap().chars().map(side_of).collect())
            .collect();
        let order = &fx["rankOrders"][0];
        let order_seat = order["seat"].as_u64().unwrap() as usize;
        let order_target = order["target"].as_u64().unwrap() as u8;
        let order_boundary = order["queuedForBoundary"].as_u64().unwrap() as u8;
        assert_eq!(order_seat, me);
        assert!(order_boundary <= LAST_EDIT_BOUNDARY);

        let cases = fx["cases"].as_object().unwrap();
        assert_eq!(cases.len(), 4);
        for (name, case) in cases {
            let ending = case["ending"].as_str().unwrap();
            let bank = case["bank"].as_bool().unwrap();
            let tape: Vec<i64> = fx["tapes"][ending]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_i64().unwrap())
                .collect();
            assert_eq!(tape.len(), 91);

            let mut seats = vec![SeatState::default(); n];
            let mut plans = vec![PlanState::default(); n];
            for i in 0..n {
                seats[i].side = windows[i][0];
            }
            let mut w87 = vec![];
            for m in 1..=MARKS {
                // Queue each window's side as a plan for its boundary (window w applies at 3w).
                if m % WINDOW == 0 && m < MARKS {
                    for i in 0..n {
                        plans[i].next_boundary = m;
                        plans[i].has_side = true;
                        plans[i].next_side = windows[i][(m / WINDOW) as usize];
                        plans[i].next_target =
                            if bank && i == order_seat && m == order_boundary { order_target } else { 0 };
                    }
                }
                let delta = tape[m as usize] - tape[m as usize - 1];
                let out = apply_mark(&mut seats, &mut plans, m, delta).unwrap();
                assert_eq!(out.final_mark, m == MARKS);
                if let Some(exp) = case["scoresAt"].get(m.to_string()) {
                    let exp: Vec<i64> =
                        exp.as_array().unwrap().iter().map(|v| v.as_i64().unwrap()).collect();
                    let got: Vec<i64> = seats.iter().map(|s| s.score).collect();
                    assert_eq!(got, exp, "{name} scores at M{m}");
                }
                if m == 87 {
                    w87 = seats.iter().map(|s| s.weight as i64).collect();
                }
            }
            let exp_w: Vec<i64> = case["timeWeightsAtM87"]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_i64().unwrap())
                .collect();
            assert_eq!(w87, exp_w, "{name} weights at M87");

            let exp_bank = case["bankMark"].as_u64().unwrap_or(0) as u8;
            assert_eq!(seats[me].bank_mark, exp_bank, "{name} bank mark");
            for (i, s) in seats.iter().enumerate() {
                if i != me {
                    assert_eq!(s.bank_mark, 0);
                }
            }

            let weights: Vec<u32> = seats.iter().map(|s| s.weight).collect();
            let scores: Vec<i64> = seats.iter().map(|s| s.score).collect();
            let tr = time_rewards(pool, &weights).unwrap();
            let exp_t: Vec<u64> = case["timeRewards"]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_str().unwrap().parse().unwrap())
                .collect();
            assert_eq!(&tr[..n], &exp_t[..], "{name} time rewards");
            let (aw, mask) = compute_awards(pool, &weights, &scores).unwrap();
            let exp_a: Vec<u64> = case["awards"]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_str().unwrap().parse().unwrap())
                .collect();
            assert_eq!(&aw[..n], &exp_a[..], "{name} awards");
            assert_eq!(aw.iter().sum::<u64>(), pool);
            assert!(mask != 0);
        }
    }
}
