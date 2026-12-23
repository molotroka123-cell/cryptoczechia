"""CC-RES-2026-01 v2.0 sensitivity. python -X utf8 sens.py. Same formula as paper section 3; G = gross price multiple over 5 years (1 = flat)."""
def tco(P,fin,sin,fx,cnet,cexit,chw,ret,G=1.0):
    w=((P*(1-fx)*(1-fin-sin)-cnet)*ret*G-cnet)*(1-fin-sin)*(1-fx)-cexit-chw
    return (1-w/(P*G))*100
def solve(f,lo,hi):
    flo=f(lo)
    for _ in range(200):
        m=(lo+hi)/2
        if (f(m)>0)==(flo>0): lo=m
        else: hi=m
    return (lo+hi)/2
R5=(1-.0015)**5
def etp(P,G=1.0): return tco(P,.0020,.0012,.0030,0,0,0,R5,G)
V={'CB Maker':dict(fin=.0025,sin=.0010,fx=.0020,ex=0),'CB Taker':dict(fin=.0050,sin=.0010,fx=.0020,ex=0),
   'CM Maker':dict(fin=.0040,sin=.0025,fx=0,ex=75),'Kr Maker':dict(fin=.0040,sin=.0008,fx=.0020,ex=0)}
def ex(P,v,net=150,hw=1990,G=1.0,sp=None,fin=None):
    d=dict(V[v]); 
    if sp is not None: d['sin']=sp
    if fin is not None: d['fin']=fin
    return tco(P,d['fin'],d['sin'],d['fx'],net,d['ex'],hw,1.0,G)
def pstar(v,**k):
    f=lambda P: ex(P,v,**k)-etp(P,k.get('G',1.0))
    return None if f(1e10)>0 else solve(f,1e4,1e10)
r=lambda x: None if x is None else int(round(x,-4))
print('== ATM per-leg spread, TCO mult (100k / 500k); ATM row carries the same CZK 1,990 wallet and 2 x CZK 150 network fee as the paper row')
for s in (.05,.07,.079,.093):
    a=tco(1e5,0,s,0,150,0,1990,1.0); b=tco(5e5,0,s,0,150,0,1990,1.0)
    print(s,round(a,2),round(b,2),'ratio vs ETP',round(a/etp(1e5),2),round(b/etp(5e5),2))
print('== ratios without ATM (paper inputs): 100k 6.64/1.97, 500k 4.81/1.55 ->',round(6.64/1.97,2),round(4.81/1.55,2))
print('== P* grid, rounded to 10k. columns: net fee 20 / 150 / 300 per tx; rows hardware wallet 964 / 1990')
for v in V:
  for hw in (964,1990):
    print(v,'hw',hw,[r(pstar(v,net=n,hw=hw)) for n in (20,150,300)])
print('== P* by price multiple G over 5y (hw 1990, net 150): G=0.5, 1, 2, 4')
for v in V: print(v,[r(pstar(v,G=g)) for g in (.5,1,2,4)])
print('== Coinbase Maker with 0.40 fee (page tier below USD 10k): 100k TCO',round(ex(1e5,'CB Maker',fin=.0040),2),'P*',round(pstar('CB Maker',fin=.0040)))
print('== Maker without spread: 500k TCO; P*')
for v in ('CB Maker','CM Maker','Kr Maker'):
    print(v,round(ex(5e5,v,sp=0),2),round(pstar(v,sp=0)))
print('== paper values 500k:',[round(ex(5e5,v),2) for v in ('CB Maker','CM Maker','Kr Maker')])
print('== fixed self-custody cost today, % of 100k / 500k: Coinbase (wallet 964, 2 x 150 unchanged); Coinmate / Kraken (wallet 964, transfer fee read from their pages averaged with 1 sat/vB, BTC 1,083,800 CZK)')
btc=1083800; oc=140e-8*btc
print('Coinbase',round((964+300)/1000,2),round((964+300)/5000,2))
for n,f in (('Coinmate',11e-6),('Kraken',15e-6)):
    fx=964+2*(f*btc+oc)/2; print(n,round(fx/1000,2),round(fx/5000,2))
