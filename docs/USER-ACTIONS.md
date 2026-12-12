# 진규님이 폰에서 할 일 — Checkride (R07 Ryze Hacks 2026)

상태: **코드·테스트(38개)·데모 영상·GitHub 푸시까지 끝났습니다.**
아래 3개만 하면 제출됩니다. 마감은 **2026-12-18(금) 16:45 KST** (12/17 23:45 PST).

---

## 1. Ryze 가입하고 Submission ID 받기 (5분)

1. 폰에서 https://ryzeapp.org/hackathon 열기
2. **Register** → Ryze 계정 만들기(이메일) → 성명·생년월일·**Solo(개인)** 선택
3. 끝나면 `RYZE-XXXXXX` 형식의 **Submission ID**가 나옵니다. 캡처해 두고 저에게 알려주세요.
4. 같은 페이지에서 **Join hackathon on Devpost** 버튼도 눌러 두세요(Devpost 로그인은 GitHub 계정).

> 이 단계만은 진규님 계정·생년월일이 필요해서 제가 대신 못 합니다. 나머지는 제가 합니다.

## 2. 데모 영상 올리기 (3분)

- 파일: `contest-board/projects/ryze-hacks-2026/checkride-demo.mp4` (1920×1080, 약 1분 15초, **무음**)
- YouTube → **공개(Public)** 업로드. 제목·설명은 아래를 그대로 써도 됩니다.

```
제목: Checkride — an oral exam for your own notes (Ryze Hacks 2026)

설명:
Your notes become an oral board: one question per note, graded on the ideas a complete answer needs.
Offline, no account, no API key.
Code: https://github.com/jin010511/Checkride
Demo: https://raw.githack.com/jin010511/Checkride/main/docs/index.html
Built for Ryze Hacks 2026 — AI in Education.
```

- 영상은 화면 녹화 + 자막입니다. 육성 해설이 필요하면 직접 녹음해 덮어써도 되지만, 이 대회는 음성 필수가 아닙니다.
- 업로드 후 **링크를 저에게 보내 주세요.**

## 3. Devpost 제출 (진규님이 마지막 버튼만)

1. https://ryzehacks.devpost.com/ → **Join hackathon**
2. **Create project** — 여기서 reCAPTCHA 타일이 떠서 진규님이 직접 눌러야 합니다.
3. `contest-board/projects/ryze-hacks-2026/SUBMISSION.md` 의 블록을 그대로 복사해 각 칸에 붙여넣기
   (Project name / Elevator pitch / About / Built with / "Try it out" 링크)
4. **Track: AI in Education** 선택, 트랙상 3개(**Best AI in Education / Best Accessible Education /
   Best Design**) 체크
5. **Ryze Submission ID** 칸에 1번에서 받은 `RYZE-XXXXXX` 입력
6. Video 칸에 2번 YouTube 링크, Repo 칸에 `https://github.com/jin010511/Checkride`
7. Submit → 확인 메일/화면 캡처를 저에게 보내 주세요.

## (선택) 데모 링크를 깔끔하게 — GitHub Pages

지금 데모 링크는 `raw.githack.com`이라 처음에 "External Content Notice" 한 번 눌러야 합니다.
저는 저장소 설정 권한이 없어서 Pages를 못 켰습니다. 30초면 됩니다:

1. https://github.com/jin010511/Checkride/settings/pages
2. Source: **Deploy from a branch** → Branch: **main** / folder: **/docs** → **Save**
3. 1~2분 뒤 https://jin010511.github.io/Checkride/ 가 열립니다. 되면 알려 주세요 — SUBMISSION.md의
   링크를 그쪽으로 바꿔 드립니다.

## 안 해도 되는 것

- 저장소 만들기 — 이미 만드셨습니다(`jin010511/Checkride`, main 푸시 완료)
- 코드·영상 제작, README·제출문 작성 — 끝났습니다
- 컴퓨터 — 필요 없습니다. 영상 업로드와 Devpost 입력 모두 폰에서 됩니다

## 참고

- 대회 규칙상 AI 사용은 허용이고 고지 의무가 있습니다. SUBMISSION.md의 "How AI was used" 칸에
  사실대로 적어 두었습니다(앱 자체에는 AI 모델이 없고, 제작 과정에 AI 보조를 썼다는 내용).
- 상금은 **현금 기준 학부 1등 $2,720 한 명**뿐이고, 2·3등과 트랙상은 상장·크레딧입니다. 참가는 무료,
  제출만 하면 참가 인증서와 .xyz 도메인·Momen 크레딧이 나옵니다.
