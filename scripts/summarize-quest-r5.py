"""Read streaming QA rows without changing source or running any game."""
import collections,csv,json,statistics,sys
from pathlib import Path

def load(name):
 p=Path(name);rows={}
 if not p.exists():return []
 for line in p.read_text().splitlines():
  try:r=json.loads(line);rows[r['index']]=r
  except (ValueError,KeyError):pass
 return list(rows.values())

def avg(a):return round(statistics.mean(a),2) if a else None
def med(a):return round(statistics.median(a),2) if a else None
def vals(rows,key):return [r[key] for r in rows if r.get(key) is not None]
def accumulate(rows,key,nested=False):
 out=collections.defaultdict(collections.Counter) if nested else collections.Counter()
 for r in rows:
  o=r.get('observation',{}).get(key,{})
  if nested:
   for k,v in o.items():out[k].update(v)
  else:out.update(o)
 return out
def mean_map(vals,n):return {k:round(v/max(n,1),2) for k,v in sorted(vals.items())}
def stats(rows):
 n=len(rows);wins=[r for r in rows if r['result']=='won'];wt=vals(wins,'elapsed')
 cats=accumulate(rows,'timeCategories');total=sum(cats.values())
 idle=accumulate(rows,'idleReasons');support=accumulate(rows,'observedSupportEffects');host=accumulate(rows,'hostEvents')
 intent=accumulate(rows,'supportIntentTime');combat=accumulate(rows,'combat');group=accumulate(rows,'group')
 floor=accumulate(rows,'floorCategories',True);chapter=accumulate(rows,'chapterCategories',True);phases=accumulate(rows,'phaseCategories',True)
 used=accumulate(rows,'actualUsedDevices')
 bad=[r['index'] for r in rows if not(r['noEarlyWin'] and r['legitimateWin'] and r['completedRoute'] and r['totalStable']) or r['actualTotal']!=r['expectedTotal'] or r['invalidAdvances'] or r['releasedItemViolations'] or r['observation'].get('sessionViolations') or r['observation'].get('dependencyViolations') or r['observation'].get('categoryBalanceError',0)>.05]
 old_idle=sum(vals(rows,'idleNoTaskPersonSeconds'));old_total=sum(vals(rows,'standingPersonSeconds'))
 return dict(rounds=n,wins=len(wins),losses=sum(r['result']=='lost' for r in rows),unfinished=sum(r['result']=='unfinished' for r in rows),
  earliest=min(wt,default=None),meanWin=avg(wt),medianWin=med(wt),meanWinClockRemaining=avg(vals(wins,'clockRemaining')),meanElapsed=avg(vals(rows,'elapsed')),
  actualTaskTotals=sorted(set(vals(rows,'actualTotal'))),finalTaskTotals=sorted(set(vals(rows,'finalTotal'))),caseCompleteRounds=sum(r.get('caseSeconds') is not None for r in rows),
  meanActive=avg(vals(rows,'checkpointWorkingSeconds')),meanConfirmedWorkPerson=avg(vals(rows,'acceptedWorkPersonSeconds')),peakWorking=max(vals(rows,'peakWorkingConcurrency'),default=0),
  meanGateOnly=avg(vals(rows,'gateOnlySeconds')),winnerMeanGateOnly=avg(vals(wins,'gateOnlySeconds')),maxGateOnly=max(vals(rows,'gateOnlySeconds'),default=0),gateOver60=sum(r['gateOnlySeconds']>60 for r in rows),gateOver120=sum(r['gateOnlySeconds']>120 for r in rows),
  meanCountdown=avg(vals(rows,'routeCountdownSeconds')),oldIdlePersonMean=avg(vals(rows,'idleNoTaskPersonSeconds')),oldUnassignedPersonMean=avg(vals(rows,'unassignedPersonSeconds')),oldIdleFraction=round(old_idle/old_total,4) if old_total else None,
  meanCategorySeconds=mean_map(cats,n),categoryShare={k:round(100*v/total,2) for k,v in sorted(cats.items())} if total else {},meanIdleReasons=mean_map(idle,n),meanSupportIntent=mean_map(intent,n),
  actualSupportEffects=dict(support),hostEvents=dict(host),actualUsedDevices=dict(used),meanFloorCategories={k:mean_map(v,n) for k,v in sorted(floor.items())},
  meanChapterCategories={k:mean_map(v,n) for k,v in sorted(chapter.items())},meanPhaseCategories={k:mean_map(v,n) for k,v in sorted(phases.items())},
  groupSharePct=round(100*group['nearPersonSeconds']/group['personSeconds'],2) if group['personSeconds'] else 0,fourGroupSharePct=round(100*group['near4PersonSeconds']/group['personSeconds'],2) if group['personSeconds'] else 0,
  groupMax=max((r['observation']['group']['largestAfterSpawn'] for r in rows),default=0),longestContinuousGroup=max((r['observation']['group']['longestGroupHoldSeconds'] for r in rows),default=0),
  combatTotals=dict(combat),maxContinuousHunterLock=max((r['observation']['combat']['maxContinuousLockSeconds'] for r in rows),default=0),
  allHuntersActuallyActive=sum(len(r['observation']['hunterActivity'])==r['hunters'] and all(g['activeSeconds']>0 for g in r['observation']['hunterActivity']) for r in rows),
  primaryActive=sum(r['activeHunter'] for r in rows),hitEvents=sum(len(r['observation']['hitEvents']) for r in rows),takeovers=sum(vals(rows,'takeovers')),observedTakeovers=sum(len(r['observation']['takeoverEvents']) for r in rows),
  activeDisconnects=sum(vals(rows,'activeDisconnects')),interruptions=sum(vals(rows,'actualInterrupts')),invalidPackets=sum(vals(rows,'ownInvalid')),rescues=sum((r.get('rescue') or {}).get('saved',0) for r in rows),
  destroyedFlashlights=sum(vals(rows,'destroyedFlashlights')),releasedItems=sum(vals(rows,'releasedItems')),releasedQuestItems=sum(vals(rows,'releasedQuestItems')),recoveredItems=sum(vals(rows,'recoveredReleasedItems')),recoveredQuestItems=sum(vals(rows,'recoveredQuestItems')),violations=bad)
def breakdown(rows):
 return {'overall':stats(rows),'byPilot':{k:stats([r for r in rows if r['pilot']==k]) for k in sorted(set(r['pilot'] for r in rows))},
  'byTeam':{str(i):stats([r for r in rows if r['count']==i]) for i in range(1,9)},'byPilotTeam':{k:{str(i):stats([r for r in rows if r['pilot']==k and r['count']==i]) for i in range(1,9)} for k in sorted(set(r['pilot'] for r in rows))},
  'byDesiredExit':{str(i):stats([r for r in rows if r['route']==i]) for i in range(4)},'byActualExit':{str(i):stats([r for r in rows if r['actualRoute']==i]) for i in range(4)},
  'byHunterCount':{str(i):stats([r for r in rows if r['hunters']==i]) for i in (1,2)},'byPrimaryType':{k:stats([r for r in rows if r['ghostType']==k]) for k in ("warden","doll","blackout")},
  'byDifficulty':{k:stats([r for r in rows if r['difficulty']==k]) for k in ("easy","normal","hard")}}
all_rows=load('all562.jsonl')
if all_rows:
 primary=[r for r in all_rows if r['suite']=='primary'];attr=[r for r in all_rows if r['suite']=='attrition'];stress=[r for r in all_rows if r['suite']=='stress'];paired=[r for r in all_rows if r['suite']=='paired']
else:primary=load('primary512.jsonl');attr=load('attrition24.jsonl');stress=load('stress24.jsonl');paired=load('paired132.jsonl')
out={'sourceTree':Path('SOURCE-TREE').read_text().strip(),'primary':breakdown(primary),'attrition':breakdown(attr),'stress':breakdown(stress),'paired':breakdown(paired),
 'attritionByMilestone':{str(c):stats([r for r in attr if r['attritionChapter']==c]) for c in (4,7,9)},
 'attritionRows':[{k:r.get(k) for k in ('index','seed','attritionChapter','attritionActualChapter','attritionAt','attritionRetained','attritionAliveBefore','activeDisconnects','attritionRemoved','result','elapsed','caseDone','actualTotal','finalTotal','attritionTakeovers','releasedItems','releasedQuestItems','recoveredReleasedItems','recoveredQuestItems','clockRemaining','routeSteps')} for r in sorted(attr,key=lambda r:r['index'])]}
if '--assert-full' in sys.argv:
 assert set(r['index'] for r in primary)==set(range(512))
 assert collections.Counter(r['pilot'] for r in primary)=={'informed':384,'native':128}
 assert len(attr)==24 and len(stress)==24 and len(paired)==2
 assert all(r['result'] in ['won','lost'] for r in primary+attr+stress+paired)
 assert not(out['primary']['overall']['violations'] or out['attrition']['overall']['violations'] or out['stress']['overall']['violations'] or out['paired']['overall']['violations'])
 assert all(r['actualTotal']==r['finalTotal']==64 for r in attr+paired)
 assert all(r['observation']['hunterActivity'] for r in primary)
 print('verified unique primary512 + attrition24 + stress24 + paired2; no rule violations',file=sys.stderr)
if '--csv' in sys.argv:
 allrows=[('primary',r) for r in primary]+[('attrition',r) for r in attr]+[('stress',r) for r in stress]+[('paired',r) for r in paired]
 roundrows=[];taskrows=[];events=[];chapters=[];floors=[]
 for suite,r in allrows:
  o=r['observation'];ref={'suite':suite,'index':r['index'],'pilot':r['pilot'],'count':r['count'],'seed':r['seed']}
  row={**ref,**{k:v for k,v in r.items() if k not in ['observation','taskTimings','chapterCounters','chapterProgress']}}
  for k in ['timeCategories','idleReasons','supportIntentTime','observedSupportEffects','hostEvents','combat','group','actualUsedDevices']:
   row.update({k+'_'+field:value for field,value in o.get(k,{}).items()})
  row.update(categoryBalanceError=o['categoryBalanceError'],sessionViolations=o['sessionViolations'],dependencyViolations=o['dependencyViolations'])
  roundrows.append(row)
  for t in r['taskTimings']:taskrows.append({**ref,**t})
  for key in ['hitEvents','takeoverEvents','removalEvents']:
   for e in o[key]:events.append({**ref,'type':key,**e})
  for c,v in r['chapterCounters'].items():chapters.append({**ref,'chapter':c,**v,**{f'category_{k}':sec for k,sec in (o['chapterCategories'].get(c,{}) or {}).items()}})
  for c,v in o['floorCategories'].items():floors.append({**ref,'floor':c,**v})
 def write(name,rows):
  fields=list(dict.fromkeys(k for row in rows for k in row))
  with open(name,'w',newline='') as f:
   w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
   for r in rows:w.writerow({k:json.dumps(v,ensure_ascii=False,separators=(',',':')) if isinstance(v,(dict,list)) else v for k,v in r.items()})
 for name,rows in [('round5-rounds.csv',roundrows),('round5-task-timings.csv',taskrows),('round5-observed-events.csv',events),('round5-chapter-time.csv',chapters),('round5-floor-time.csv',floors)]:write(name,rows)
print(json.dumps(out,ensure_ascii=False,indent=2))
