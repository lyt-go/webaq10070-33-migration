import { renderBulletin } from './bulletin.js';
import { installLegacyRedirect } from './src/legacy-redirect';

// 根路径旧简报书签（/desk.html）同样一次性迁到发布前缀；
// 已在前缀内时返回 false，正常初始化简报编辑台。
if (!installLegacyRedirect()) {
  const draft = document.querySelector('#draft');
  const article = document.querySelector('#published');
  draft.value = localStorage.getItem('field-bulletin') ?? '<p>北岭步道开放</p>';
  renderBulletin(article, draft.value);
  document.querySelector('#save').addEventListener('click', () => {
    localStorage.setItem('field-bulletin', draft.value);
    renderBulletin(article, draft.value);
  });
}
