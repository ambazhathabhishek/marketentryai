import pandas as pd,json
from decimal import Decimal
d=pd.read_csv('/tmp/p5b/obs.csv',dtype={'value':str,'flag':str})
RENAME={'size_empl':'size_emp'}
out=[];meta={}
for ds,g in d.groupby('dataset_code'):
    j=json.load(open(f'/tmp/p5b/raw/{ds}.json'))
    if 'error' in j or 'id' not in j:
        for _,r in g.iterrows(): out.append((r.id,ds,'unverifiable','api_error',None,None)); continue
    ids=j['id'];size=j['size'];idx={k:j['dimension'][k]['category']['index'] for k in ids}
    meta[ds]={'api_dims':ids,'updated':j.get('updated'),'label':j.get('label')}
    st=j.get('status',{});val=j.get('value',{})
    for _,r in g.iterrows():
        dm={RENAME.get(k,k):v for k,v in json.loads(r.dims).items()};dm['time']=str(r.year)
        miss=[k for k in ids if k not in dm]; extra=[k for k in dm if k not in ids]
        if miss or extra: out.append((r.id,ds,'unverifiable',f'dim_mismatch miss={miss} extra={extra}',None,None));continue
        if any(dm[k] not in idx[k] for k in ids):
            bad=[k for k in ids if dm[k] not in idx[k]]
            out.append((r.id,ds,'missing_from_api',f'code_not_in_api:{bad}',None,None));continue
        p=0
        for k,s in zip(ids,size): p=p*s+idx[k][dm[k]]
        lv=val.get(str(p));lf=st.get(str(p)) or ''
        sf=r.flag if isinstance(r.flag,str) else ''
        sv=r.value
        if lv is None:
            cls='missing_from_api' if not lf else 'missing_from_api'; note=f'api_status={lf}'
        else:
            nm=Decimal(str(lv))==Decimal(sv) if isinstance(sv,str) else False
            cls='exact_match' if nm and lf==sf else ('revised_value' if not nm and lf==sf else ('revised_flag' if nm else 'revised_value_and_flag'));note=''
        out.append((r.id,ds,cls,note,lv,lf))
o=pd.DataFrame(out,columns=['id','dataset_code','classification','note','live_value','live_flag'])
m=d.merge(o,on=['id','dataset_code'])
m.to_csv('/tmp/p5b/recon.csv',index=False); json.dump(meta,open('/tmp/p5b/meta.json','w'),indent=1)
print(pd.crosstab(m.dataset_code,m.classification,margins=True))
print(m[m.classification!='exact_match'].note.value_counts().head(20))
