import { drawFrame } from './sprite.js';

function preview(canvas, character, skin) {
  const image = new Image();
  image.onload = () => {
    if (!canvas.isConnected) return;
    const ctx = canvas.getContext('2d');
    drawFrame(ctx, image, skin, 0);
    canvas.dataset.loaded = 'true';
  };
  image.onerror = () => { canvas.dataset.error = 'true'; };
  image.src = `../../assets/${character}/${skin}-atlas.png`;
}
export class Wardrobe {
  constructor(command, notify) {
    this.command = command; this.notify = notify; this.key = ''; this.filter = '全部';
    document.querySelector('#main').insertAdjacentHTML('beforeend', `<section class="page" id="page-wardrobe"><div class="page-heading"><div><div class="overline">A LITTLE WARDROBE OF JOY</div><h1>今天，想和谁一起？</h1><p>选一位伙伴，再为它挑一件喜欢的衣服。点击即换装，自动记住。</p></div><span class="wardrobe-count"></span></div><div id="character-picker" class="character-picker"></div><div class="wardrobe-toolbar"><div><h2>小小衣橱</h2><p id="wardrobe-caption"></p></div><div id="skin-filters" class="skin-filters"></div></div><div class="skin-grid" id="skin-grid"></div><div class="soft-note">♡ 提醒时也会穿着选中的衣服。寿司只会躺着眨眼，寿司师傅有专属动作。</div></section>`);
    document.querySelector('#skin-filters').addEventListener('click', event => {
      const target = event.target.closest('[data-filter]'); if (!target) return;
      this.filter = target.dataset.filter; this.renderSkins();
    });
    document.querySelector('#character-picker').addEventListener('click', async event => {
      const target = event.target.closest('[data-character]'); if (!target) return;
      await this.choose(target.dataset.character, this.state.settings.skin);
    });
    document.querySelector('#skin-grid').addEventListener('click', async event => {
      const target = event.target.closest('[data-skin]'); if (!target) return;
      await this.choose(this.state.settings.character, target.dataset.skin);
    });
  }
  async choose(character, skin) {
    const result = await this.command('appearance', { character, skin });
    if (result) {
      this.update(result);
      const role = result.appearance.characters.find(c => c.id === character), outfit = result.appearance.skins.find(s => s.id === skin);
      this.notify(`${role.name}换上了「${outfit.name}」。`);
    }
  }
  update(state) {
    this.state = state;
    document.querySelector('.wardrobe-count').textContent = `${state.appearance.characters.length} 位伙伴 · ${state.appearance.skins.length} 套外观`;
    const key = `${state.settings.character}/${state.settings.skin}`;
    if (key === this.key) return;
    const changedRole = this.key.split('/')[0] !== state.settings.character;
    this.key = key;
    if (changedRole) {
      const picker = document.querySelector('#character-picker'); picker.replaceChildren();
      for (const character of state.appearance.characters) {
        const button = document.createElement('button'); button.className = 'character-choice'; button.dataset.character = character.id;
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; canvas.setAttribute('aria-label', character.name);
        const name = document.createElement('b'); name.textContent = character.name;
        const english = document.createElement('small'); english.textContent = character.english;
        const info = document.createElement('span'); info.append(name, english);
        const check = document.createElement('i'); check.textContent = '✓'; button.append(canvas, info, check); picker.append(button);
        preview(canvas, character.id, 'classic');
      }
    }
    document.querySelectorAll('.character-choice').forEach(button => {
      const selected = button.dataset.character === state.settings.character;
      button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', selected);
    });
    if (changedRole) this.renderSkins(); else this.markSelected();
  }
  renderSkins() {
    const { settings, appearance } = this.state;
    const role = appearance.characters.find(c => c.id === settings.character);
    document.querySelector('#wardrobe-caption').textContent = `${role.name}的 ${appearance.skins.length} 套外观 · 预览与桌宠保持一致`;
    const filters = document.querySelector('#skin-filters'); filters.replaceChildren();
    for (const filter of ['全部', '日常', '职业', '节日', '幻想']) {
      const button = document.createElement('button'); button.textContent = filter; button.dataset.filter = filter;
      button.classList.toggle('selected', this.filter === filter); filters.append(button);
    }
    const grid = document.querySelector('#skin-grid'); grid.replaceChildren();
    for (const skin of appearance.skins.filter(s => this.filter === '全部' || s.category === this.filter)) {
      const button = document.createElement('button'); button.className = `skin-card theme-${skin.id}`; button.dataset.skin = skin.id; button.setAttribute('aria-label', `${role.name} · ${skin.name}`);
      const stage = document.createElement('div'); stage.className = 'skin-stage';
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
      const badge = document.createElement('span'); badge.className = 'skin-category'; badge.textContent = skin.category;
      const chosen = document.createElement('span'); chosen.className = 'skin-chosen'; chosen.textContent = '✓ 已穿戴';
      stage.append(badge, canvas, chosen);
      const info = document.createElement('div'); info.className = 'skin-info';
      const name = document.createElement('b'); name.textContent = skin.name;
      const text = document.createElement('p'); text.textContent = skin.description;
      info.append(name, text); button.append(stage, info); grid.append(button);
      preview(canvas, settings.character, skin.id);
    }
    this.markSelected();
  }
  markSelected() {
    document.querySelectorAll('.skin-card').forEach(button => {
      const selected = button.dataset.skin === this.state.settings.skin;
      button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', selected);
    });
  }
}
