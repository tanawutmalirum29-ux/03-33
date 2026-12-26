"""Compare the exact current 5m/summary snapshot against accepted previous
562 scenario IDs. Never equate mechanical maze escape to team score."""
import json,collections,statistics,sys,pathlib
oldp=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '../polish-final2/all562.jsonl')
newp=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else 'all562.jsonl')
old={x['index']:x for x in map(json.loads,oldp.open())}
newrows=list(map(json.loads,newp.open()))
new={x['index']:x for x in newrows}
assert len(new)==len(newrows),'duplicate new scenario ID'
assert new.keys()<=old.keys(),'unexpected scenario ID'
full='--assert-full' in sys.argv
if full:assert len(new)==len(old)==562 and new.keys()==old.keys()
changed=collections.Counter()
violations=[]
for i,x in new.items():
 y=old[i]
 # Ignore the additional measurement-only field and wall-clock runtime.
 for k,v in x.items():
  if k not in ('roundOutcome','runtimeMs') and v!=y.get(k):changed[k]+=1
 r=x.get('roundOutcome')
 if not r:
  violations.append((i,'missing-outcome'));continue
 survivors=r.get('survivors',[])
 roster=[p.get('slot') for p in survivors]
 if r.get('total')!=x['count'] or len(survivors)!=x['count'] or len(set(roster))!=len(roster):violations.append((i,'original-roster-count'))
 escaped=sum(p.get('status')=='escaped' for p in survivors)
 if escaped!=r.get('escaped'):violations.append((i,'escape-count'))
 expected='survivors' if 2*escaped>r['total'] else 'draw' if 2*escaped==r['total'] and r['total']>0 else 'hunter'
 if r.get('winner')!=expected:violations.append((i,'threshold'))
 if x['result']!='won' and escaped:violations.append((i,'escape-on-loss'))
 if x['result']=='won' and not escaped:violations.append((i,'no-escape-on-win'))
 if len(r.get('hunters',[]))!=x['hunters']:violations.append((i,'hunter-roster-count'))
 if x['suite'] in ('attrition','paired') and (r['total']!=8 or r['winner']!='hunter'):violations.append((i,'attrition-initial-score'))
 if x['invalidAdvances'] or not x['noEarlyWin'] or not x['legitimateWin'] or not x['completedRoute'] or not x['totalStable'] or x['actualTotal']!=x['expectedTotal'] or x['releasedItemViolations'] or x['observation']['categoryBalanceError']>.05 or x['observation']['sessionViolations'] or x['observation']['dependencyViolations']:violations.append((i,'game-rule'))
def stat(rows):
 times=[r['elapsed'] for r in rows if r['result']=='won']
 scores=collections.Counter((r.get('roundOutcome') or {}).get('winner','unmeasured') for r in rows)
 mech=collections.Counter(r['result'] for r in rows)
 esc=collections.Counter(str((r.get('roundOutcome') or {}).get('escaped','?')) for r in rows)
 idle=sum(r['idleNoTaskPersonSeconds'] for r in rows);standing=sum(r['standingPersonSeconds'] for r in rows)
 return {'rounds':len(rows),'mechanical':dict(mech),'teamScore':dict(scores),'escapeCountDistribution':dict(esc),'earliest':min(times,default=None),'meanWin':round(statistics.mean(times),2) if times else None,'medianWin':round(statistics.median(times),2) if times else None,'meanGateOnly':round(statistics.mean(r['gateOnlySeconds'] for r in rows),2) if rows else None,'maxGateOnly':max((r['gateOnlySeconds'] for r in rows),default=None),'oldIdleWeightedPct':round(100*idle/standing,2) if standing else None}
def matched(rows):
 prior=[old[x['index']] for x in rows]
 return {'new':stat(rows),'old':stat(prior),'resultFlips':dict(collections.Counter(old[x['index']]['result']+'->'+x['result'] for x in rows if x['result']!=old[x['index']]['result'])),'elapsedChanged':sum(x['elapsed']!=old[x['index']]['elapsed'] for x in rows)}
out={'completed':len(new),'violations':violations,'changedKeys':dict(changed),'all':matched(newrows)}
out['suites']={s:matched([x for x in newrows if x['suite']==s]) for s in ('primary','attrition','stress','paired')}
primary=[x for x in newrows if x['suite']=='primary']
out['primaryByTeam']={str(n):matched([x for x in primary if x['count']==n]) for n in range(1,9)}
out['primaryByPilot']={p:matched([x for x in primary if x['pilot']==p]) for p in ('informed','native')}
out['primaryByHunters']={str(n):matched([x for x in primary if x['hunters']==n]) for n in (1,2)}
out['primaryByGhost']={t:matched([x for x in primary if x['ghostType']==t]) for t in ('warden','doll','blackout')}
out['primaryByDifficulty']={t:matched([x for x in primary if x['difficulty']==t]) for t in ('easy','normal','hard')}
out['attritionByChapter']={str(n):matched([x for x in newrows if x['suite']=='attrition' and x['attritionChapter']==n]) for n in (4,7,9)}
out['stressByStrategy']={t:matched([x for x in newrows if x['suite']=='stress' and x['strategy']==t]) for t in ('fastest-known','rush','group')}
out['paired']=[{'index':x['index'],'chapter':x['attritionChapter'],'new':{'result':x['result'],'elapsed':x['elapsed'],'caseDone':x['caseDone'],'outcome':x['roundOutcome']},'old':{'result':old[x['index']]['result'],'elapsed':old[x['index']]['elapsed'],'caseDone':old[x['index']]['caseDone']}} for x in newrows if x['suite']=='paired']
print(json.dumps(out,indent=2))
if full:assert not violations,violations
