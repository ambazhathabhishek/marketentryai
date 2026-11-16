import pandas as pd,json,requests,itertools,sys,time
B='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
d=pd.read_csv('/tmp/p5b/obs.csv')
RENAME={'size_empl':'size_emp'}
for ds,g in d.groupby('dataset_code'):
    dims=g.dims.map(json.loads)
    keys=sorted(set(k for x in dims for k in x))
    params=[('format','JSON'),('lang','EN')]
    for k in keys:
        if k=='geo': continue
        for v in sorted(set(x[k] for x in dims)): params.append((RENAME.get(k,k),v))
    for y in sorted(g.year.unique()): params.append(('time',str(y)))
    t=time.time()
    try:
        r=requests.get(B+ds,params=params,timeout=180); st=r.status_code
        open(f'/tmp/p5b/raw/{ds}.json','wb').write(r.content)
    except Exception as e: st=str(e)
    print(ds,st,round(time.time()-t,1),flush=True)
# metadata
for ds in list(d.dataset_code.unique())+['prc_ppp_ind']:
    r=requests.get(B+ds,params={'format':'JSON','lang':'EN','geo':'DE','time':'2024'} if ds!='prc_ppp_ind' else {'format':'JSON','geo':'DE','lastTimePeriod':1},timeout=120)
    open(f'/tmp/p5b/raw/{ds}.meta.json','wb').write(r.content); print('meta',ds,r.status_code)
