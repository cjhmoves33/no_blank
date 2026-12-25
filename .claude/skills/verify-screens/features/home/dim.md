# 어두워짐 전환

동작 줄이기를 켠 사람은 입장 연출과 나가기 연출 대신, 화면이 짧게 어두워졌다가 밝아지며 바뀌는 전환을 봅니다. 가장 어두울 때 화면이 바뀌므로, 그때까지 조작부는 전환 직전의 모습으로 남습니다.

## 세부 기능

- `dim-enter` 입장하면 어두워졌다가 3인칭 시점으로 밝아집니다. 어두워지는 동안에는 "← 나가기"가 보이지 않습니다.
- `dim-exit-while-typing` 말하기 입력 칸을 연 채 나가면, 어두워지는 동안 "← 나가기"는 남아 있지만 입력 칸은 바로 닫힙니다(`6fdca0d`).
- `dim-exit` 나가면 어두워졌다가 입장하기 전과 같은 디오라마 시점으로 밝아집니다.

## 가는 길

- 운영체제에서 동작 줄이기를 켜고 홈에 입장하거나 나갑니다. 드라이버는 `reduced-motion:on` 으로 켭니다.

## driver.mjs 로 움직이기

준비:

- 기준 상태에서 시작합니다. 증거 폴더 `.claude/verify/home/dim/` 를 비우고 시작합니다.
- 전환은 0.6초라서, 그 중간을 확인할 때는 `animation-speed:0.1` 로 늦추고 확인한 뒤 `animation-speed:1` 로 되돌립니다.

- **입장하고, 말을 적다가 나가기.**

  ```bash
  node .claude/skills/verify-screens/driver.mjs home:/ .claude/verify/home/dim \
    reduced-motion:on wait:2000 shot:outside click-text:'입장하기 0/4' type:민수 animation-speed:0.1 press:Enter wait:1500 shot:darkening-in \
    check:'!document.body.innerText.includes("← 나가기")' animation-speed:1 wait:1500 check:'document.body.innerText.includes("← 나가기")' shot:inside \
    press:Enter type:'나가면서 하는 말' animation-speed:0.1 click-text:'← 나가기' \
    check:'document.body.innerText.includes("← 나가기") && document.querySelector("input") === null' wait:1500 shot:darkening-out \
    animation-speed:1 wait:1500 check:'document.body.innerText.includes("입장하기 0/4")' wait:1000 shot:left same:outside,left
  ```

  나간 직후의 `check` 는 아직 어두워지는 중이고("← 나가기"가 남음) 입력 칸은 이미 닫혔는지를 함께 봅니다. 실패하면 `6fdca0d` 의 결함입니다. `darkening-in` 은 어두운 디오라마 시점, `darkening-out` 은 어두운 3인칭 시점입니다.

## 함정

- `animation-speed` 는 Web Animations 만 늦춥니다. 3D 장면과 server 의 시간은 그대로 흐릅니다.
- 동작 줄이기를 켜면 디오라마 시점이 커서를 따라 기울지 않으므로, `same` 으로 비교하기 전에 8초를 기다리지 않아도 됩니다.
