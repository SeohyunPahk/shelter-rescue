import { CONFIG } from './config.js';
import { createStorage, AccessError } from './storage.js';

const main = document.querySelector('#main');
const message = document.querySelector('#message');
let storage, shelterId = '', currentView = 'landing', isBusy = false, expiryTimer;
const ID_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,39}$/;
const fields = ['name','age','gender','bloodType','rh','conditions','medication','allergies','contactName','contactRelation','contactPhone','startPoint','route','expectedReturn','notes'];
const shield = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg>';
const person = '<svg class="role-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="24" cy="15" r="7"/><path d="M10 39v-5a14 14 0 0 1 28 0v5M16 39h16"/></svg>';
const rescueIcon = '<svg class="role-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M24 4 7 11v12c0 11 17 21 17 21s17-10 17-21V11Z"/><path d="M24 15v16M16 23h16"/></svg>';
const phoneIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m5 3 4 1 1 5-2 2a14 14 0 0 0 5 5l2-2 5 1 1 4c-1 5-9 2-14-3S-1 4 5 3Z"/></svg>';
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text = value => escape(value?.trim() || '미입력');

function notify(value = '', error = false) {
  message.textContent = value;
  message.hidden = !value;
  message.classList.toggle('error', error);
}
function showError(error) {
  console.error(error);
  notify(error instanceof AccessError || !error.code ? error.message : '저장소에 연결하지 못했습니다. 인터넷 연결과 Firebase 설정을 확인한 후 다시 시도해 주세요.', true);
}
async function busy(action) {
  if (isBusy) return;
  isBusy = true;
  const buttons = [...document.querySelectorAll('button')];
  buttons.forEach(button => button.disabled = true);
  main.setAttribute('aria-busy', 'true');
  try { await action(); } catch (error) { showError(error); }
  finally { isBusy = false; buttons.forEach(button => button.disabled = false); main.removeAttribute('aria-busy'); }
}
function render(html, view) {
  clearTimeout(expiryTimer);
  main.innerHTML = html;
  currentView = view;
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}
function updateId(id) {
  shelterId = id;
  document.querySelector('#shelter-id').textContent = id || '미선택';
  document.querySelector('#change-id').hidden = !id;
  document.querySelector('#home-link').href = id ? `?id=${encodeURIComponent(id)}` : '?';
}
function backButton() { return '<button class="back" type="button" data-home>처음으로</button>'; }
function bindHome() { main.querySelector('[data-home]')?.addEventListener('click', home); }
async function home(event) {
  event?.preventDefault();
  if (isBusy) return;
  await busy(async () => {
    await storage.lock();
    notify();
    landing();
  });
}
function landing() {
  if (!shelterId) {
    render(`<span class="eyebrow">SHELTER RESCUE</span><h1>쉘터 ID를<br>입력해 주세요.</h1><p class="intro">쉘터 외피에 표시된 ID를 입력하면<br>사용자 정보 등록과 구조대 조회를 시작합니다.</p>
      <form id="id-form" class="login-box"><label class="field"><span>쉘터 ID</span><input name="shelterId" maxlength="40" required placeholder="예: SH-0001" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="id-help"><small id="id-help">영문 대문자, 숫자, - 또는 _ 조합 (2~40자)</small></label><button class="button" type="submit">이 쉘터로 시작</button></form>`, 'landing');
    document.querySelector('#id-form').addEventListener('submit', event => {
      event.preventDefault();
      const id = event.target.elements.shelterId.value.trim().toUpperCase();
      if (!ID_PATTERN.test(id)) return notify('쉘터 ID는 영문·숫자로 시작하는 2~40자의 영문 대문자, 숫자, - 또는 _ 조합이어야 합니다.', true);
      const url = new URL(location.href); url.searchParams.set('id', id);
      history.replaceState(null, '', url);
      updateId(id); notify(); landing();
    });
    return;
  }
  render(`<span class="eyebrow">READY FOR RESCUE</span><h1>구조에 필요한 정보를<br>가까이, 빠르게.</h1><p class="intro">쉘터 사용 전 정보를 등록하고,<br>구조 현장에서는 필요한 내용을 확인하세요.</p>
    <div class="role-grid"><button class="role-button" id="user-button" type="button">${person}<span><strong>일반 사용자</strong><small>내 구조 정보 등록 · 수정</small></span></button>
    <button class="role-button rescue" id="rescuer-button" type="button">${rescueIcon}<span><strong>구조대</strong><small>접근 코드로 구조 정보 확인</small></span></button></div>
    <div class="privacy-note">${shield}<p><strong>필요한 순간에만 확인하는 정보</strong>등록한 정보는 본인의 수정 화면과 코드 인증을 마친 구조대 화면에 표시됩니다.</p></div>`, 'landing');
  document.querySelector('#user-button').addEventListener('click', () => busy(userForm));
  document.querySelector('#rescuer-button').addEventListener('click', () => { notify(); login(); });
}
function inputField(key, label, options = {}) {
  const { type = 'text', max = 120, placeholder = '', full = false, required = false, hint = '' } = options;
  return `<label class="field${full ? ' full' : ''}"><span>${label}${required ? '<em>필수</em>' : ''}</span><input name="${key}" type="${type}" maxlength="${max}" ${required ? 'required' : ''} ${key === 'age' ? 'min="0" max="130" step="1" inputmode="numeric"' : ''} ${key === 'contactPhone' ? 'inputmode="tel" pattern="[+0-9() .-]{7,30}"' : ''} placeholder="${placeholder}" autocomplete="off"${hint ? ` aria-describedby="hint-${key}"` : ''}>${hint ? `<small id="hint-${key}">${hint}</small>` : ''}</label>`;
}
function selectField(key, label, options) {
  return `<label class="field"><span>${label}</span><select name="${key}"><option value="">선택 안 함</option>${options.map(value => `<option value="${value}">${value}</option>`).join('')}</select></label>`;
}
function area(key, label, placeholder, max = 1500) {
  return `<label class="field full"><span>${label}</span><textarea name="${key}" maxlength="${max}" placeholder="${placeholder}"></textarea></label>`;
}
async function userForm() {
  notify();
  const saved = await storage.get(shelterId);
  render(`${backButton()}<span class="eyebrow">MY RESCUE INFORMATION</span><h1>내 구조 정보</h1><p class="intro">도움이 필요할 때 전달할 정보를 적어 주세요.<br>모르는 항목은 비워 두어도 됩니다.</p>
    <div class="privacy-note">${shield}<p>입력한 정보는 구조대 코드 인증 후 표시됩니다. 본인은 등록한 브라우저에서 수정할 수 있습니다.${storage.mode === 'local' ? ' 데모에서는 이 브라우저에만 저장됩니다.' : ''}</p></div>
    <form id="profile-form">
      <fieldset><legend>기본 정보</legend><div class="field-grid">
      ${inputField('name','이름',{required:true,max:80,placeholder:'사용자 이름'})}
      ${inputField('age','나이',{type:'number',placeholder:'만 나이'})}
      ${selectField('gender','성별',['여성','남성','기타','응답하지 않음'])}
      </div></fieldset>
      <fieldset><legend>건강 정보</legend><div class="field-grid">
      ${selectField('bloodType','혈액형 (ABO)',['A','B','O','AB'])}${selectField('rh','Rh 인자',['Rh+','Rh-'])}
      ${area('conditions','지병 · 질환','질환명과 구조대에 전달할 내용을 적어 주세요.')}
      ${area('medication','복용 중인 약','약 이름, 복용량 등 알고 있는 내용을 적어 주세요.')}
      ${area('allergies','알레르기','약물, 음식 등 해당하는 내용을 적어 주세요.')}
      </div></fieldset>
      <fieldset><legend>비상연락처</legend><div class="field-grid">
      ${inputField('contactName','연락받을 분 이름',{max:80})}${inputField('contactRelation','관계',{max:80,placeholder:'예: 가족, 동행인'})}
      ${inputField('contactPhone','전화번호',{type:'tel',max:30,full:true,placeholder:'예: 010-0000-0000',hint:'전화 걸기 버튼에 사용됩니다. 숫자, +, -, 괄호를 입력할 수 있습니다.'})}
      </div></fieldset>
      <fieldset><legend>등산 계획</legend><div class="field-grid">
      ${inputField('startPoint','출발지',{max:200,full:true,placeholder:'산 이름 · 출발 지점'})}
      ${area('route','예정 경로','출발지 → 경유지 → 하산 지점 순서로 적어 주세요.')}
      ${inputField('expectedReturn','하산 예정 시각',{type:'datetime-local',full:true,hint:'현지 시각 기준으로 입력해 주세요. 위치는 자동 수집하지 않습니다.'})}
      </div></fieldset>
      <fieldset><legend>특이사항</legend>${area('notes','추가로 전달할 내용','동행 여부, 의사소통 등 참고할 내용을 적어 주세요.')}</fieldset>
      <label class="consent"><input name="consent" type="checkbox" required><span>구조대 확인을 위한 정보 저장에 동의합니다. 시연에는 가상 정보만 입력합니다.</span></label>
      <div class="form-actions"><button class="button" type="submit">구조 정보 저장</button><p class="form-hint" style="margin-top:12px">쉘터를 재사용할 때에는 구조대 화면에서 정보를 초기화하세요.</p></div>
    </form>`, 'user');
  bindHome();
  const form = document.querySelector('#profile-form');
  fields.forEach(key => { form.elements[key].value = saved?.profile?.[key] || ''; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    busy(async () => {
      const data = Object.fromEntries(fields.map(key => [key, form.elements[key].value.trim()]));
      if (!data.name) { form.elements.name.focus(); throw new Error('이름을 입력해 주세요.'); }
      await storage.save(shelterId, data);
      notify('구조 정보를 저장했습니다. 같은 쉘터 ID에서 다시 수정할 수 있습니다.');
      window.scrollTo(0, 0);
    });
  });
}
function login() {
  render(`${backButton()}<span class="eyebrow">RESCUER ACCESS</span><h1>구조대 전용 조회</h1><p class="intro">현장에서 확인한 쉘터의 구조 정보를 조회합니다. 구조대 접근 코드를 입력해 주세요.</p>
    <form id="login-form" class="login-box"><label class="field"><span>구조대 접근 코드</span><input type="password" name="accessCode" required minlength="3" inputmode="numeric" maxlength="128" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="접근 코드 입력" aria-describedby="access-help"><small id="access-help">인증 후 최대 15분 동안 확인할 수 있습니다.</small></label><button type="submit" class="button">구조 정보 확인</button></form><p class="login-foot">정보가 보이지 않으면 쉘터 ID와 네트워크 연결을 확인해 주세요.</p>`, 'login');
  bindHome();
  document.querySelector('#login-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = event.target.elements.accessCode;
    const code = input.value;
    input.value = '';
    busy(async () => { notify(); await storage.authorize(code); await rescuerCard(); });
  });
}
function infoRow(label, value) { return `<div class="info-row"><dt>${label}</dt><dd>${text(value)}</dd></div>`; }
function formatDate(value) {
  if (!value) return '미입력';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR', {year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
}
async function rescuerCard() {
  const record = await storage.get(shelterId, 'rescuer');
  if (!record) {
    render(`${backButton()}<span class="eyebrow">RESCUE INFORMATION</span><h1>등록된 정보가<br>없습니다.</h1><div class="empty"><p>이 쉘터는 아직 정보를 등록하지 않았거나 초기화되었습니다.</p></div><button type="button" class="button secondary" id="refresh">다시 확인</button>`, 'card');
    bindHome();
    document.querySelector('#refresh').addEventListener('click', () => busy(rescuerCard));
    startExpiry();
    return;
  }
  const p = record.profile;
  const phone = (p.contactPhone || '').replace(/[^+\d]/g, '');
  const validPhone = /^\+?\d{7,15}$/.test(phone);
  const blood = p.bloodType ? `${escape(p.bloodType)} <span style="font-size:24px">${escape(p.rh || 'Rh 미입력')}</span>` : '미입력';
  render(`${backButton()}<span class="eyebrow">RESCUE INFORMATION</span><div class="card-heading"><div><h1 class="name">${text(p.name)}</h1><p class="person-detail">${p.age ? `${escape(p.age)}세` : '나이 미입력'} · ${text(p.gender)}</p></div><span class="card-tag">사용자 입력 정보</span></div>
    <p class="updated">최종 저장 ${escape(formatDate(record.updatedAt))}<br>표시 시각은 이 기기의 현지 시각입니다.</p>
    <section class="critical-card" aria-label="주요 건강 정보"><div class="blood-label">혈액형</div><div class="blood-value">${blood}${!p.bloodType && p.rh ? `<span style="display:block;font-size:20px">${escape(p.rh)}</span>` : ''}</div>
    <dl style="margin:0"><div class="critical-line"><dt>지병 · 질환</dt><dd>${text(p.conditions)}</dd></div><div class="critical-line"><dt>알레르기</dt><dd>${text(p.allergies)}</dd></div></dl></section>
    <section class="card-section"><h2>비상연락처</h2><dl class="info-list">${infoRow('이름 · 관계',[p.contactName,p.contactRelation].filter(Boolean).join(' · '))}${infoRow('전화번호',p.contactPhone)}</dl>
    ${validPhone ? `<a class="button contact-call" href="tel:${escape(phone)}">${phoneIcon}비상연락처로 전화</a>` : '<p class="card-foot">전화할 수 있는 번호가 등록되지 않았습니다.</p>'}</section>
    <section class="card-section"><h2>등산 계획</h2><dl class="info-list">${infoRow('출발지',p.startPoint)}${infoRow('예정 경로',p.route)}${infoRow('하산 예정',formatDate(p.expectedReturn))}</dl></section>
    <section class="card-section"><h2>추가 정보</h2><dl class="info-list">${infoRow('복용 중인 약',p.medication)}${infoRow('특이사항',p.notes)}</dl></section>
    <button type="button" id="reset-button" class="button danger">정보 초기화</button><p class="card-foot">구조 정보는 사용자가 직접 입력한 내용입니다.<br>초기화하면 이 쉘터의 저장 정보를 삭제할 수 있습니다.</p>`, 'card');
  bindHome();
  document.querySelector('#reset-button').addEventListener('click', () => {
    document.querySelector('#reset-id').textContent = shelterId;
    document.querySelector('#reset-dialog').showModal();
  });
  startExpiry();
}
function startExpiry() {
  // UI hides sensitive content on timeout; Firestore rules independently enforce server expiry.
  expiryTimer = setTimeout(() => {
    document.querySelector('#reset-dialog').close('cancel');
    login(); notify('조회 시간이 만료되었습니다. 코드를 다시 입력해 주세요.');
    storage.lock().catch(showError);
  }, Math.min(CONFIG.sessionMinutes, 15) * 60000);
}
document.querySelector('#reset-dialog').addEventListener('close', event => {
  if (event.target.returnValue !== 'reset') return;
  busy(async () => { await storage.reset(shelterId); await rescuerCard(); notify('정보를 초기화했습니다. 이 쉘터를 다시 등록할 수 있습니다.'); });
});
document.querySelector('#home-link').addEventListener('click', event => {
  if (storage) home(event);
  else event.preventDefault();
});
document.querySelector('#change-id').addEventListener('click', () => busy(async () => {
  await storage.lock();
  const url = new URL(location.href); url.searchParams.delete('id');
  history.replaceState(null, '', url); updateId(''); notify(); landing();
}));
// Avoid leaving a stale visible rescue card after another tab deletes/edits demo data.
window.addEventListener('storage', event => {
  if (storage?.mode === 'local' && currentView === 'card' && event.key === `shelter-rescue:v1:${shelterId}`) busy(rescuerCard);
});

try {
  storage = await createStorage();
  const banner = document.querySelector('#mode-banner');
  banner.textContent = storage.mode === 'local' ? '데모 모드 · 이 브라우저에만 저장되며 다른 기기와 공유되지 않습니다.' : 'Firebase 연결 · 같은 쉘터 ID의 정보를 기기 간 공유합니다.';
  banner.classList.toggle('shared', storage.mode === 'firebase');
  const rawId = new URLSearchParams(location.search).get('id');
  const normalizedId = rawId?.trim().toUpperCase();
  if (normalizedId && ID_PATTERN.test(normalizedId)) updateId(normalizedId);
  else if (rawId) notify('URL의 쉘터 ID가 올바르지 않습니다. 외피의 ID를 직접 입력해 주세요.', true);
  landing();
} catch (error) {
  document.querySelector('#mode-banner').textContent = '저장소 연결 실패 · 설정 또는 네트워크를 확인해 주세요.';
  document.querySelector('#mode-banner').classList.add('error');
  render('<h1>연결을 확인해 주세요.</h1><p>저장소를 준비하지 못했습니다. 설정과 인터넷 연결을 확인한 뒤 새로고침해 주세요.</p><button class="button" type="button" id="retry">다시 연결</button>', 'error');
  document.querySelector('#retry').addEventListener('click', () => location.reload());
  showError(error);
}
