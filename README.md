# DoomGuard · 둠가드

어벤져스 둠스데이 관련 게시글, 댓글, 사진과 유튜브 영상을 가리는 Chrome 및 Firefox 확장 프로그램입니다. 경고를 누르면 선택한 항목을 열 수 있습니다.

**[설치용 DoomGuard-Chrome-2.1.0.zip 다운로드](https://github.com/a01056903552/DoomGuard/releases/download/v2.1.0/DoomGuard-Chrome-2.1.0.zip)** · [사용 안내](사용안내.txt) · [모델 및 라이브러리 출처](ai/NOTICE.txt)

## Chrome 설치

1. [릴리스](https://github.com/a01056903552/DoomGuard/releases/latest)에서 **DoomGuard-Chrome-2.1.0.zip**을 받아 압축을 풉니다. GitHub가 자동 생성하는 Source code 압축본에는 AI 모델과 실행 라이브러리가 빠져 있습니다.
2. 데스크톱 Chrome 116 이상에서 `chrome://extensions`를 열고 개발자 모드를 켭니다.
3. **압축해제된 확장 프로그램을 로드합니다**를 선택한 뒤 `manifest.json`이 있는 DoomGuard 폴더를 지정합니다.
4. 기존 탭을 새로고침합니다. 설치한 폴더는 그대로 보관하세요.

## Firefox 설치

데스크톱 Firefox 140 이상에서 [Mozilla 서명본 DoomGuard-Firefox-2.1.0.xpi](https://github.com/a01056903552/DoomGuard/releases/download/v2.1.0/DoomGuard-Firefox-2.1.0.xpi)를 열어 설치하세요. 파일이 저장되면 `about:addons`에서 톱니바퀴 메뉴의 **파일에서 부가 기능 설치**를 선택하세요.

## 2.1.0 변경 사항

- 같은 작업에서 추가된 상위·하위 요소를 한 번만 검사합니다.
- 반복되는 문구와 동일한 AI 요청을 재사용하고 토큰 가중치를 메모리에 더 작게 저장합니다.
- Firefox용 백그라운드 페이지를 추가했습니다. 두 브라우저 모두 유튜브 구독 탭에서는 제목만 검사합니다.

## 검사 범위

| 위치 | 기본 검사 | 기기 내 AI를 켰을 때 |
| --- | --- | --- |
| 일반 웹페이지 | 글, 댓글, 사진 설명 및 주변 문구 | 글의 문맥도 검사 |
| 유튜브 구독 탭 | 영상 제목만 검사 | 제목의 문맥만 추가 검사 |
| 유튜브 홈·검색·추천 | 제목과 관련 문구 | 제목, 썸네일 이미지, 한국어·영어 OCR |

AI는 기본적으로 꺼져 있습니다. 켜면 기존 규칙을 유지하면서 관련도 75점 이상인 항목도 가립니다. 팝업에서 기준과 추가 차단어를 조정할 수 있습니다. 점수는 관련도 지표이며 오차단과 미감지가 발생할 수 있습니다.

## 개인정보 및 권한

웹페이지에 표시된 항목을 검사하기 위해 HTTP 및 HTTPS 페이지에 접근합니다. 설정은 브라우저 로컬 저장소에 보관하고 AI는 확장 프로그램의 백그라운드 문서에서 실행합니다. 외부 AI 서비스에 글이나 사진을 보내지 않습니다. 썸네일을 직접 읽을 수 없으면 유튜브 이미지 서버에서 다시 요청할 수 있습니다.

## 소스 코드로 작업하기

설치용 ZIP을 푼 뒤 이 저장소의 같은 경로에 있는 파일을 덮어쓰면 모델과 라이브러리를 유지한 채 코드를 수정할 수 있습니다. 수정 후 확장 프로그램 관리 화면에서 새로고침하세요.

Firefox 제출본은 main 브랜치의 저장소 루트에서 Python 3.10 이상으로 아래 명령을 실행하면 만들 수 있습니다. 공식 Chrome ZIP의 해시를 확인한 뒤 Firefox 전용 파일을 적용하고 모델과 어휘 데이터를 분할합니다. 출력 ZIP은 서명 전 개발용입니다.

```sh
python firefox/build.py DoomGuard-Chrome-2.1.0.zip DoomGuard-Firefox-unsigned-2.1.0.zip
```

v2.1.0 Chrome 설치 파일 SHA-256

`0f20c837442f1a7935773a49387f98c37d2f3e25f8891bbacd144bebb1638280`


v2.1.0 Firefox 서명본 SHA-256

`302d5f6bc63631bb25f79d4441e0234ad76cd35546011a7a8e34d03215e21cf6`
