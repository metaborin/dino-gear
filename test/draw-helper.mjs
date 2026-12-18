import assert from 'node:assert/strict';
import {regionOf,weight} from '../docs/js/islands.js';
import {draw,drawPool} from '../docs/js/session.js';

// Use the interior of a weighted interval when a fixture requires an exact species.
export function drawId(p,id) {
  const z=regionOf(id),ids=drawPool(p,z);
  const sum=list=>list.reduce((n,k)=>n+weight(k),0);
  assert.ok(ids.includes(id));
  const middle=sum(ids.slice(0,ids.indexOf(id)))+weight(id)/2;
  return draw(p,()=>middle/sum(ids),z);
}
