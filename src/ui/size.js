import { bindSizeSlider } from './size-slider.js';
const syncSize = bindSizeSlider(document.querySelector('#size'), document.querySelector('#value'), size => window.buddy.command('size', size));
const update = state => syncSize(state.settings.petSize);
document.querySelector('#close').onclick = () => window.buddy.command('size-close');
window.buddy.onState(update);
window.buddy.getState().then(update);
