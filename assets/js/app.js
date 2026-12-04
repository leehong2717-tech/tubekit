/* TubeKit — app shell: mode tabs, modals, boot */
(function () {
  'use strict';
  var TK = window.TK;
  var booted = { thumb: false, shorts: false };

  var MODALS = {
    guide: {
      title: 'TubeKit 사용 가이드',
      html:
        '<h3>1. 썸네일 스튜디오</h3>' +
        '<ol>' +
        '<li>왼쪽 <b>원클릭 프리셋</b> 5종 중 하나를 누르면 제목·색·스티커가 한 번에 세팅됩니다.</li>' +
        '<li><b>배경 이미지</b>를 끌어다 놓고, 캔버스에서 드래그해 위치를, 마우스 휠로 확대·축소합니다.</li>' +
        '<li>글자를 클릭하면 오른쪽 <b>속성 패널</b>에서 글꼴·크기·외곽선·그림자·형광·박스를 조정합니다.</li>' +
        '<li>스티커(속보·충격·100%·실화·화살표·강조 원·테두리)를 추가하고 모서리 핸들로 크기를 바꿉니다.</li>' +
        '<li><b>피드 미리보기</b>로 실제 유튜브 PC/모바일·다크/라이트 피드에서의 모습을 확인합니다.</li>' +
        '<li><b>PNG 다운로드</b>를 누르면 1280×720 고화질 썸네일이 저장됩니다.</li>' +
        '</ol>' +
        '<h3>2. 쇼츠 제작기</h3>' +
        '<ol>' +
        '<li>이미지를 여러 장 올리면 순서대로 컷이 됩니다. <b>샘플 3컷</b>으로 먼저 확인해 보세요.</li>' +
        '<li>각 컷을 누르면 <b>재생 시간(2~10초)</b>·<b>모션(줌인/줌아웃/팬/정지)</b>·<b>자막</b>을 정할 수 있습니다.</li>' +
        '<li>오른쪽에서 자막 폰트·크기·외곽선·박스·위치를 한 번에 바꿉니다.</li>' +
        '<li><b>세이프존 가이드</b>로 유튜브 쇼츠 UI가 가리는 영역을 확인합니다. (영상에는 저장되지 않음)</li>' +
        '<li>BGM(MP3/WAV/M4A)을 올리고 볼륨을 맞춘 뒤 <b>영상 내보내기</b>를 누르면 MP4(또는 WebM)로 저장됩니다.</li>' +
        '</ol>' +
        '<h3>3. 단축키 · 팁</h3>' +
        '<ul>' +
        '<li>선택한 글자·스티커: <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> 1px 이동, <kbd>Shift</kbd>+방향키 10px</li>' +
        '<li><kbd>Delete</kbd> 선택 요소 삭제 · <kbd>Esc</kbd> 미리보기/창 닫기</li>' +
        '<li>썸네일은 휴대폰에서도 글자가 읽히도록 <b>제목을 짧고 굵게</b> 유지하는 것이 좋습니다.</li>' +
        '<li>영상 내보내기는 <b>실제 재생 시간만큼</b> 걸립니다. 녹화 중에는 탭을 닫지 마세요.</li>' +
        '</ul>' +
        '<p class="mnote">모든 처리는 현재 브라우저 안에서만 이루어지며, 새로고침하면 작업 내용이 사라집니다. 중요한 결과물은 꼭 다운로드해 두세요.</p>'
    },
    privacy: {
      title: '개인정보처리방침',
      html:
        '<p>TubeKit(이하 "서비스")은 이용자의 개인정보를 소중히 여기며, 다음과 같이 처리 방침을 안내합니다. 시행일: 2026년 12월 4일</p>' +
        '<h3>1. 수집하는 개인정보</h3>' +
        '<p>서비스는 <b>회원가입·로그인·결제 기능이 없으며, 이름·전화번호·이메일 등 개인정보를 수집하지 않습니다.</b> 문의를 위해 이용자가 자발적으로 남긴 내용 외에는 개인정보를 저장하지 않습니다.</p>' +
        '<h3>2. 이미지·음악 파일의 처리</h3>' +
        '<p>이용자가 올린 이미지와 음악 파일은 <b>이용자의 브라우저 메모리 안에서만</b> 처리됩니다. 서비스 운영자의 서버로 전송되거나 저장되지 않으며, 페이지를 새로고침하거나 닫으면 즉시 사라집니다.</p>' +
        '<h3>3. 쿠키 및 저장 기능</h3>' +
        '<p>서비스는 자체적으로 쿠키를 사용하지 않습니다. 다만 화면 설정(선택한 탭 등)은 브라우저 메모리에만 유지되며 별도로 저장되지 않습니다.</p>' +
        '<h3>4. 제3자 서비스</h3>' +
        '<ul>' +
        '<li><b>GitHub Pages</b>: 정적 웹사이트 호스팅. 접속 시 GitHub의 서버 로그(IP, 브라우저 정보 등)가 생성될 수 있습니다.</li>' +
        '<li><b>Google Fonts · jsDelivr</b>: 글꼴 파일 제공. 접속 시 해당 사업자에 요청 기록이 남을 수 있습니다.</li>' +
        '</ul>' +
        '<p>서비스는 광고·분석 도구를 사용하지 않으며, 이용자의 작업물을 제3자에게 판매·제공하지 않습니다.</p>' +
        '<h3>5. 이용자의 권리</h3>' +
        '<p>모든 작업물은 이용자의 기기에 있으므로, 삭제를 원하실 경우 브라우저 탭을 닫거나 새로고침하면 됩니다.</p>' +
        '<h3>6. 문의</h3>' +
        '<p>개인정보 관련 문의: <a href="https://github.com/leehong2717-tech/tubekit/issues" target="_blank" rel="noopener">GitHub 저장소 이슈</a></p>' +
        '<p class="mnote">본 방침은 서비스 개선에 따라 변경될 수 있으며, 변경 시 이 페이지에 게시합니다.</p>'
    },
    terms: {
      title: '이용약관',
      html:
        '<p>본 약관은 TubeKit(이하 "서비스")의 이용 조건을 정합니다. 시행일: 2026년 12월 4일</p>' +
        '<h3>1. 서비스의 내용</h3>' +
        '<p>서비스는 브라우저에서 유튜브 썸네일 이미지와 세로형(9:16) 영상을 제작·저장할 수 있는 무료 도구입니다. 설치와 회원가입이 필요하지 않습니다.</p>' +
        '<h3>2. 이용료</h3>' +
        '<p>서비스는 현재 <b>무료</b>로 제공됩니다. 유료화 시 사전에 공지합니다.</p>' +
        '<h3>3. 이용자의 책임</h3>' +
        '<ul>' +
        '<li>이용자가 업로드하는 이미지·음악·문구의 <b>저작권과 초상권</b>은 이용자가 직접 확인해야 합니다.</li>' +
        '<li>타인의 권리를 침해하거나, 법령 또는 유튜브 정책에 위반되는 콘텐츠 제작에 서비스를 사용할 수 없습니다.</li>' +
        '<li>서비스가 제공하는 프리셋·디자인은 자유롭게 사용할 수 있으나, 서비스 자체를 복제·재판매하는 행위는 금지합니다.</li>' +
        '</ul>' +
        '<h3>4. 결과물의 보관</h3>' +
        '<p>작업 내용은 이용자의 브라우저에만 존재하며, 브라우저 종료·새로고침·기기 변경 시 사라집니다. 서비스는 결과물을 보관·복구해 드리지 않으므로 <b>필요한 파일은 직접 다운로드</b>하시기 바랍니다.</p>' +
        '<h3>5. 보증의 한계</h3>' +
        '<p>서비스는 현재 상태 그대로 제공되며, 브라우저·기기 환경에 따라 일부 기능(영상 녹화 등)이 제한될 수 있습니다. 서비스 이용으로 발생한 결과물의 품질·업로드 결과에 대해 보증하지 않습니다.</p>' +
        '<h3>6. 서비스 변경 및 중단</h3>' +
        '<p>서비스는 사전 고지 후 기능을 변경하거나 제공을 중단할 수 있습니다.</p>' +
        '<h3>7. 문의</h3>' +
        '<p><a href="https://github.com/leehong2717-tech/tubekit/issues" target="_blank" rel="noopener">GitHub 저장소 이슈</a>로 문의해 주세요.</p>'
    }
  };

  function openModal(key) {
    var m = MODALS[key];
    if (!m) return;
    var root = document.getElementById('modalRoot');
    document.getElementById('modalTitle').textContent = m.title;
    document.getElementById('modalBody').innerHTML = m.html;
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    var closeBtn = root.querySelector('.modal-head .icon-btn');
    if (closeBtn) closeBtn.focus();
  }
  function closeModal() {
    var root = document.getElementById('modalRoot');
    if (!root) return;
    root.hidden = true;
    document.body.style.overflow = '';
  }

  function setMode(mode) {
    var isThumb = mode === 'thumb';
    var vThumb = document.getElementById('view-thumb');
    var vShorts = document.getElementById('view-shorts');
    vThumb.hidden = !isThumb;
    vShorts.hidden = isThumb;
    document.querySelectorAll('.mode-tab').forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (!isThumb) {
      if (!booted.shorts) { booted.shorts = true; }
      requestAnimationFrame(function () { if (TK.shorts) TK.shorts.resize(); });
    } else {
      requestAnimationFrame(function () {
        if (TK.thumb) TK.thumb.render();
      });
    }
    try { history.replaceState(null, '', mode === 'shorts' ? '#shorts' : '#thumbnail'); } catch (e) { }
    if (window.innerWidth <= 1040) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function boot() {
    if (TK.thumb) TK.thumb.init();
    if (TK.shorts) TK.shorts.init();
    booted.thumb = true;

    document.querySelectorAll('.mode-tab').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });
    document.querySelectorAll('[data-modal]').forEach(function (b) {
      b.addEventListener('click', function () { openModal(b.getAttribute('data-modal')); });
    });
    var root = document.getElementById('modalRoot');
    if (root) {
      root.addEventListener('click', function (e) {
        if (e.target.getAttribute('data-close')) closeModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (root && !root.hidden) { closeModal(); return; }
      var fv = document.getElementById('feedView');
      if (fv && !fv.hidden) { fv.hidden = true; document.body.style.overflow = ''; }
    });

    if (location.hash === '#shorts') setMode('shorts');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
