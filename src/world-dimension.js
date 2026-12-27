// Ordinary actors and map points implicitly inhabit world 0. A positive
// host-issued id is a private round dimension; floor ids remain unchanged.
export const photoDimension=p=>Number.isInteger(p?.worldId)&&p.worldId>0?p.worldId:0;
export const samePhotoDimension=(a,b)=>photoDimension(a)===photoDimension(b);
export const dimensionPoint=(p,at)=>photoDimension(p)?{...at,worldId:photoDimension(p)}:at;

// Map systems are scoped independently of actor dimension. Real map ticks
// use default 0; a photo map tick temporarily selects its own world id.
const active=new WeakMap(),maps=new WeakMap();
export const mapDimension=game=>game&&(active.get(game)??(game.osman?.inside?game.osman.portal?.worldId:0))||0;
export const actorInMap=(game,actor)=>photoDimension(actor)===mapDimension(game);
export function setDimensionMap(game,id,map){let list=maps.get(game);if(!list)maps.set(game,list=new Map());if(map)list.set(id,map);else list.delete(id);}
export const dimensionMapFor=(game,actor)=>photoDimension(actor)?maps.get(game)?.get(photoDimension(actor))||game:game;
export function withMapDimension(game,id,fn){
 const prior=mapDimension(game);if(id)active.set(game,id);else active.delete(game);
 try{return fn();}finally{if(prior)active.set(game,prior);else active.delete(game);}
}
// Authored static geometry has no world identity; real/live actor records
// and dynamic entities do. Only use this for geometry, not projections or
// direct interaction/effect targets which require samePhotoDimension.
const dynamic=p=>!!p&&(Object.hasOwn(p,'worldId')||p.job!=null||p.hearts!=null||p.lives!=null||p.echo===true);
export const sameGeometryDimension=(a,b)=>!dynamic(a)||!dynamic(b)||samePhotoDimension(a,b);
