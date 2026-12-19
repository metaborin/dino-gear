import assert from 'node:assert/strict';
import test from 'node:test';
import {SaveSlots,key,parse,slotKey,slots} from '../docs/js/storage.js';
import {newPlayer,startMix} from '../docs/js/session.js';
import {titleScreen} from '../docs/js/title.js';

function memory(initial){
  const data=new Map(initial);
  return {data,store:()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)})};
}
test('slot one restores the exact legacy save and does not overwrite or duplicate it',()=>{
  const legacy=newPlayer();
  legacy.settings.volume=77;
  const raw=JSON.stringify(legacy);
  const {data,store}=memory([[key,raw]]);
  const shelf=new SaveSlots(store);
  assert.deepEqual(slots.map(slot=>shelf.summary(slot).state),['active','empty','empty']);
  assert.equal(shelf.open(1).state.settings.volume,77);
  assert.equal(shelf.open(2).state.settings.volume,50);
  assert.equal(data.get(slotKey(1)),raw);
  assert.equal(data.get(key),raw);
  legacy.settings.volume=9;
  data.set(key,JSON.stringify(legacy)); // cached pre-migration tab
  assert.equal(new SaveSlots(store).open(1).state.settings.volume,77);
});
test('all three adventures persist independently, including settings and open exercises',()=>{
  const {data,store}=memory();
  const shelf=new SaveSlots(store);
  for(const slot of slots){
    const book=shelf.open(slot);
    const p=book.state;
    p.settings.volume=10*slot;
    if(slot===2) assert.ok(startMix(p));
    assert.equal(book.save(),true);
  }
  const other=new SaveSlots(store);
  assert.deepEqual(slots.map(slot=>other.open(slot).state.settings.volume),[10,20,30]);
  assert.deepEqual(slots.map(slot=>!!other.open(slot).state.active),[false,true,false]);
  assert.equal(data.has(key),false);
});
test('reset affects only the selected slot and stale same-slot writes cannot undo it',()=>{
  const raw=JSON.stringify({...newPlayer(),power:1});
  const {data,store}=memory([[key,raw]]);
  const shelf=new SaveSlots(store),other=new SaveSlots(store);
  const stale=other.open(1),one=shelf.open(1),two=shelf.open(2);
  two.state.settings.volume=25;
  assert.ok(two.save());
  one.reset();
  assert.equal(stale.save(),false);
  assert.deepEqual(slots.map(slot=>new SaveSlots(store).summary(slot).state),['empty','active','empty']);
  assert.equal(new SaveSlots(store).open(1).state.power,0);
  assert.equal(new SaveSlots(store).open(2).state.settings.volume,25);
  assert.equal(data.get(key),raw);
});
test('invalid legacy remains intact; temporary slots do not leak into one another',()=>{
  const {store,data}=memory([[key,'broken legacy']]);
  const shelf=new SaveSlots(store);
  assert.equal(shelf.summary(1).state,'invalid');
  assert.equal(shelf.open(1).status,'invalid');
  assert.equal(data.get(key),'broken legacy');
  const temporary=new SaveSlots(()=>{throw new Error('blocked')});
  temporary.open(1).state.settings.volume=7;
  assert.equal(temporary.open(2).state.settings.volume,50);
  assert.equal(temporary.open(1).state.settings.volume,7);
});
test('title represents three named slots and reports progress from the correct adventure',()=>{
  const {store}=memory();
  const shelf=new SaveSlots(store);
  assert.ok(startMix(shelf.open(2).state));
  // open() ordinarily reloads a slot, so save this particular instance first.
  const active=shelf.open(2); assert.ok(startMix(active.state));assert.ok(active.save());
  const html=titleScreen(slots.map(slot=>shelf.summary(slot)));
  assert.equal((html.match(/data-go="slot-[123]"/g)||[]).length,3);
  assert.match(html,/ぼうけんデータ 2.*とちゅうの ５もん：0 \/ 5/s);
});

test('sound starts on for new adventures or missing settings, not for saved mutes',()=>{
  const fresh=newPlayer();
  assert.equal(fresh.settings.sound,true);
  delete fresh.settings.sound;
  assert.equal(parse(JSON.stringify(fresh)).settings.sound,true);
  fresh.settings.sound=false;
  fresh.settings.volume=0;
  const {store}=memory([[key,JSON.stringify(fresh)]]);
  const shelf=new SaveSlots(store);
  assert.equal(shelf.open(1).state.settings.sound,false);
  assert.equal(shelf.open(1).state.settings.volume,0);
  assert.equal(shelf.open(2).state.settings.sound,true);
  assert.equal(parse(JSON.stringify({...fresh,settings:{...fresh.settings,sound:'off'}})),undefined);
});
