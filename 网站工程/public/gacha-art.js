(() => {
  'use strict';

  const paper = '感谢您来看我的作品集，谢谢您的时间。';
  const gifts = {
    scarf: { name: '针织围巾', detail: '已经围好啦。' },
    mittens: { name: '连指手套', detail: '已经戴好啦。' }
  };

  function button(action, label, primary = true) {
    return `<button class="gacha-button${primary ? ' gacha-primary' : ''}" type="button" data-winter-action="${action}">${label}</button>`;
  }

  function meter(state) {
    const marks = [0, 1, 2].map(index => `<i${state.draws.length > index ? ' class="is-filled"' : ''}></i>`).join('');
    return `<div class="gacha-meter"><span class="gacha-coin-count"><i class="gacha-gold-piece" aria-hidden="true"></i>金币 <b>${state.coins}</b></span>
      <span class="gacha-progress">已拆 ${state.draws.length} / 3 <span aria-hidden="true">${marks}</span></span></div>`;
  }

  function stage(illustration, content) {
    return `<div class="gacha-counter"><div class="gacha-showcase" aria-hidden="true">${illustration}</div>
      <div class="gacha-controls">${content}</div></div>`;
  }

  function machine(state) {
    let heading, description, actions;
    if (state.note) {
      heading = '三颗都拆开啦'; description = '最后那张小纸条，还可以再读一次。';
      actions = button('note', '再读纸条');
    } else if (!state.umbrella) {
      heading = '先去拿把伞吧'; description = '带上 5 颗粉钻找大喵换伞，再来这里投金币。';
      actions = '<button class="gacha-button gacha-primary" type="button" data-walk="mio">去找大喵</button>';
    } else if (state.coins < 1) {
      heading = '还差一枚金币'; description = '街上有三枚金币，捡到一枚就能扭一次。'; actions = '';
    } else {
      heading = '扭一颗看看？'; description = '投进一枚金币，转一下旋钮。';
      actions = button('spin', '投币扭一次');
    }
    return stage('<div class="gacha-dispenser"></div>', `<h3>${heading}</h3><p>${description}</p>${actions}`);
  }

  function view(mode, state, reward) {
    if (mode === 'machine' && state.pending) mode = 'sealed';
    const result = { title: '街角扭蛋机', icon: '', content: '' };
    if (mode === 'note' || (mode === 'reward' && reward === 'note')) {
      result.title = '一张小纸条';
      result.content = `<div class="gacha-paper-holder"><div class="gacha-paper"><p>${paper}</p><span aria-hidden="true" class="gacha-paper-heart">♡</span></div></div>
        <div class="gacha-note-actions">${button('machine', '收好纸条')}</div>`;
    } else if (mode === 'reward' && gifts[reward]) {
      const gift = gifts[reward];
      result.title = '扭蛋拆开了';
      result.content = stage(`<div class="gacha-gift gacha-gift-${reward}"></div>`,
        `<h3>${gift.name}</h3><p>${gift.detail}</p>${button('machine', '收下礼物')}`);
    } else if (mode === 'turning') {
      result.content = stage('<div class="gacha-dispenser is-turning"></div>', '<h3>咔哒，咔哒……</h3><p role="status">扭蛋滚下来啦。</p>');
    } else if (mode === 'sealed') {
      result.content = stage('<div class="gacha-unopened"><i></i></div>', `<h3>一颗小扭蛋</h3><p>里面装了什么呢？</p>${button('reveal', '拆开扭蛋')}`);
    } else {
      result.content = machine(state);
    }
    result.content += meter(state);
    return result;
  }

  window.KadaiGacha = { view };
})();
