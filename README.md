# TubeKit · 튜브킷

유튜브 **썸네일 제작기**와 **쇼츠 제작기**를 하나로 합친 브라우저 스튜디오.
설치·회원가입·워터마크 없이 100% 클라이언트 사이드로 동작합니다.

- 라이브: https://leehong2717-tech.github.io/tubekit/
- 가이드: https://leehong2717-tech.github.io/tubekit/guides/thumbnail-ctr/ · https://leehong2717-tech.github.io/tubekit/guides/shorts-safezone/

## 기능

### 🖼️ 썸네일 스튜디오 (1280×720)
- 원클릭 프리셋 5종 (속보/뉴스, 미스터리/다큐, 재테크/경고, 브이로그/감성, 게임/하이라이트)
- 이미지 드래그&드롭 업로드, 캔버스 드래그 이동·휠/핀치 확대·모서리 핸들 크기 조절·중앙 스냅
- 색감 보정(밝기·대비·채도·블러·비네팅·컬러 오버레이)
- 멀티 텍스트 레이어, 폰트/크기/그라데이션 색/2중 외곽선/그림자/글로우/형광/박스
- 스티커(속보·충격·실화·단독·HOT·화살표·강조 원) 이동·리사이즈
- **되돌리기 40단계** — 상단 `되돌리기` 버튼 또는 `Ctrl+Z` / `⌘+Z`
- 실제 유튜브 피드 미리보기 (PC/모바일 × 다크/라이트)
- 1280×720 PNG 원클릭 다운로드

### 🎬 쇼츠 제작기 (1080×1920)
- 이미지 여러 장 업로드, 순서 변경·삭제, 컷별 2~10초
- Ken Burns 모션(줌인/줌아웃/팬/정지) + 페이드 전환
- 컷별 자막 + 스타일(폰트·크기·외곽선·박스·상/중/하)
- 유튜브 쇼츠 UI 세이프존 가이드, 데모 컷 4개
- BGM(MP3/WAV/M4A) 업로드 + 볼륨
- 타임라인 스크러버·실시간 재생
- `Canvas.captureStream()` + `MediaRecorder` → MP4(지원 시) / WebM 자동 다운로드
  - 녹화된 blob의 실제 헤더(`ftyp` / Matroska 시그니처)를 바이트로 확인해 확장자를 결정하고, 완료 모달에서 `<video>`로 바로 재생합니다.

### 📚 가이드 · 정책
- 가이드 페이지 2종: `guides/thumbnail-ctr/`(CTR·1280×720 규격), `guides/shorts-safezone/`(세이프존·1080×1920)
- 스튜디오 안에서 `가이드` 버튼(헤더)과 왼쪽 패널 하단 링크로 바로 이동, 가이드에서는 `← 스튜디오로 돌아가기`
- 이용약관·개인정보처리방침 모달 내장
- SEO: title/description/canonical/OG/Twitter + JSON-LD `WebApplication`·`FAQPage`, `robots.txt`, `sitemap.xml`, `404.html`

## 구조

```
index.html              스튜디오 UI (헤더·썸네일·쇼츠·가이드/약관 모달)
style.css               다크 스튜디오 UI
app.js                  프리셋·썸네일 엔진·쇼츠 엔진·내보내기·되돌리기
guides/thumbnail-ctr/   썸네일 CTR·규격 가이드 (SEO 랜딩)
guides/shorts-safezone/ 쇼츠 세이프존 가이드 (SEO 랜딩)
assets/                 og.png·favicon.svg·가이드용 css(이전 엔진 js 포함)
robots.txt / sitemap.xml / 404.html
```

빌드 도구 없음. 정적 파일 그대로 GitHub Pages에서 서빙합니다.

## 개인정보

업로드한 이미지·음악은 브라우저 메모리에서만 처리되며 서버로 전송되지 않습니다.
