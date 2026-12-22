# Reference simulation used to verify pvt-docs/03 §6 (2026-12-22). Ground truth for engine + rules.rs.
# Run: python3 packages/engine/reference/fixture_sim.py  (last block rewrites fixtures/canonical-round.json)
from fractions import Fraction as Fr
offs=[0,2,-1,3,-3,0,4,1,-1,-4,2,3,5,4,6,-3,-4,-2,0,-1,2,6,3,0,-3,3,0,2,0,0]
def rnd(x): # nearest, half up
    import math; return math.floor(x+Fr(1,2))
def tape(ending):
    p=[None]*91
    for i,o in enumerate(offs): p[3*i]=10000+o
    for i in range(29):
        a,b=p[3*i],p[3*i+3]
        p[3*i+1]=rnd(a+Fr(b-a,3)); p[3*i+2]=rnd(a+Fr(2*(b-a),3))
    p[88]=9996;p[89]=9994;p[90]=9997 if ending=='A' else 9990
    return p
sides={'Kai':"SSFFSSSSLLLLSFFLLSFFFFFLLSSSLL",'Mia':"LLSSLLLFFFFFFLFFFLLSLLSLLLLLFF",
'You':"SSSSSSSSSSSLFLSSSSSSSSSSSSFLLSS",'Leo':"SLLLLFFFFLFSSSSSLLSSSFFLSSLLSS"}
# careful: build from table groups
tbl={'Kai':"SSFFS SSSLL LLSFF LLSFF FFFLL SSSLL",'Mia':"LLSSL LLFFF FFFLF FFLLS LLSLL LLLFF",
'You':"SSSSS SSSSS SLFLS SSSSS SSSSS FLLSS",'Leo':"SLLLL FFFFL FSSSS SLLSS SFFLS SLLSS"}
names=['Kai','Mia','You','Leo']
S={'L':1,'S':-1,'F':0}
def run(ending,bank):
    p=tape(ending); w={n:[S[c] for c in tbl[n].replace(' ','')] for n in names}
    score={n:0 for n in names}; weight={n:0 for n in names}; side={n:w[n][0] for n in names}
    armed=None; snaps={}
    for m in range(1,91):
        dp=p[m]-p[m-1]
        for n in names: score[n]+=side[n]*dp
        top=max(score.values())
        if top>0:
            L=[n for n in names if score[n]==top]
            for n in L:
                if side[n]!=0: weight[n]+=Fr(60,len(L))
        # bank eval
        if armed and side['You']!=0 and score['You']>0:
            k=armed; ahead=sum(1 for n in names if n!='You' and score[n]>=score['You'])
            if ahead<=k-1: side['You']=0; armed=None; snaps['bank']=m
        if m%3==0 and m<90:
            wi=m//3
            for n in names: side[n]=w[n][wi]
            if m==87 and bank: armed=1
        if m in(30,60,87,88,89,90): snaps[m]=[score[n] for n in names]
        if m==87: snaps['w87']=[float(weight[n]) for n in names]
    pool=30_000_000
    t=[ (pool*30*weight[n].numerator//weight[n].denominator)//540000 if True else 0 for n in names]
    # exact: floor(pool*30*w/540000) with w possibly fractional (60/L integer for L<=6? 60/4=15, 60/3=20,60/2=30)
    t=[int(pool*30*weight[n]/540000) for n in names]
    fin=pool-sum(t); top=max(score.values()); W=[n for n in names if score[n]==top]
    aw=[t[i]+(fin//len(W) if names[i] in W else 0) for i in range(4)]
    return snaps,[x/1e6 for x in t],[x/1e6 for x in aw]
for e in 'AB':
    for b in (True,False):
        s,t,a=run(e,b); print(e,'bank' if b else 'hold',s,'time',t,'awards',a)
p=tape('A'); print('M65-90 offsets', [x-10000 for x in p[65:91]])
st=[4,3,2,1,0,-1,-2,-3,-1,1,3,2,1,0,1,1,2,1,1,0,0,0,0,-4,-6,-3]; print('stitch match', st==[x-10000 for x in p[65:91]])
import json
def us(xs): return [int(round(x*1e6)) for x in xs]
out={"name":"canonical-round","source":"pvt-docs/03-Architecture-and-QA.md §6 (verified by independent simulation 2026-12-22)",
 "units":{"tick":"1 cent","priceTicksAtAnchor":10000,"tokenDecimals":6},
 "pool":"30000000","seats":names,"me":2,
 "windowSides":{n:tbl[n].replace(' ','') for n in names},
 "windowSidesNote":"letter w (0-based) is the effective side from M(3w) to M(3w+3); L=+1 S=-1 F=0",
 "rankOrders":[{"seat":2,"target":1,"queuedForBoundary":87,"activeMarks":[87,88,89],"note":"Your Short + Bank at #1, queued with 6s left; omitted in the 'hold' variants"}],
 "tapes":{"A":tape('A'),"B":tape('B')},"cases":{}}
for e in 'AB':
  for b in (True,False):
    s,t,a=run(e,b)
    out["cases"][f"{e}-{'bank' if b else 'hold'}"]={"ending":e,"bank":b,
      "scoresAt":{str(k):s[k] for k in (30,60,87,88,89,90)},
      "bankMark":s.get('bank'),"timeWeightsAtM87":[int(x) for x in s['w87']],
      "timeRewards":[str(x) for x in us(t)],"awards":[str(x) for x in us(a)]}
json.dump(out,open('/home/kai/World/Code/Hackathon/MagicBlock/Blitv11/packages/engine/fixtures/canonical-round.json','w'),indent=1)
print("ok")
