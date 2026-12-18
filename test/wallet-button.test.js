const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const desktop = 'dist/assets/' + fs.readdirSync('dist/assets').find(f => /^index-.*\.js$/.test(f));
for (const file of [desktop, process.env.FALCON_MOBILE_UI].filter(Boolean)) {
  test('Ana ekran cüzdan kontrolü '+file, async () => {
    const source = fs.readFileSync(file, 'utf8');
    assert.match(source, /topbar-actions`,children:\[\w+\.id==="dashboard"&&\w+.jsx\(FalconWalletBtn,\{\}\)/);
    const code = source.slice(source.indexOf('function FalconWalletBtn()'), source.indexOf('function FalconSyncBtn('));
    let busy = false, count = 0, calls = 0, result;
    const events = [];
    const stubs = [
      () => ({t:key=>key,lang:'tr'}),
      () => ({toast:key=>events.push(key), refresh:()=>events.push('refresh'),errorText:e=>e.code}),
      () => () => events.push('notify'),
      {useState:()=>[busy,v=>busy=v]},
      async force => { assert.equal(force,true); calls++; return result; },
      {jsx:(type, props)=>props}, 'spinner', 'wallet'
    ];
    const names = file === desktop ? 'z V Ql _ Zl R Ua Do' : 'L z Hl d Vl I Ma _o';
    const window = {falcon:{wallets:{check:true},db:{get:async()=>({n:count})}}};
    const render = vm.runInNewContext(code+'\nFalconWalletBtn', {
      window, ...Object.fromEntries(names.split(' ').map((name,i)=>[name,stubs[i]]))
    });
    assert.equal(render()['aria-label'],'Kripto cüzdanları güncelle');
    await render().onClick();
    assert.equal(calls,0);
    count = 1;
    for (result of [null,{ok:false,error:'failed'}, ...[
      {added:[],errors:[]},{added:[{}],errors:[]},{added:[],swaps:[{}],errors:[{}]}
    ].map(data=>({ok:true,data}))]) {
      const pending = render().onClick();
      assert.equal(render().disabled,true);
      assert.equal(render().children.className,'spin');
      await render().onClick();
      await pending;
      assert.equal(render().disabled,false);
    }
    assert.equal(calls,5);
    assert.deepEqual(events,['wallets.none','wallets.offline','failed','wallets.nothingNew',
      'refresh','notify','refresh','notify','wallets.offline']);
  });
}
