# 캐릭터 에셋 근거 자료

홈의 캐릭터로 쓸 무료 3D 에셋 후보를 비교한 자료입니다. 조건(이슈 #64)은 CC0 처럼 자유롭게 쓸 수 있는 라이선스, glTF 또는 GLB 형식, 걷기와 서 있기 애니메이션, 밝고 부드러운 파스텔 톤의 모서리가 둥근 장난감 같은 화풍이고, 색만 파스텔 톤으로 바꿔서 씁니다. 후보를 비교 페이지에 나란히 띄워 본 뒤, KayKit Adventurers 1.0 의 `Rogue` 를 망토 없이 쓰기로 정했습니다. 이 모델은 MVP 1차의 기본 모습이고, 캐릭터 꾸미기(#66)에서 부품을 고르게 되면 다시 정할 수 있습니다.

2026-11-30 에 조사했습니다. 내려받을 수 있었던 GLB 는 직접 열어서, JSON 청크(애니메이션, 재질, 메시, 뼈, 접근자)를 읽고, three 0.187.0 의 `GLTFLoader` 와 `AnimationMixer` 로 headless Chrome 에서 불러와 서 있기와 걷기 자세의 크기를 쟀습니다. 크기는 정점마다 뼈의 움직임을 적용한 위치(`Box3.expandByObject(object, true)`, `getVertexPosition`)로 쟀습니다. 받지 못한 파일은 아래에 따로 적었습니다.

## 비교

파일을 열어 본 후보는 Kenney 와 KayKit 두 곳입니다. Quaternius 는 glTF 파일을 받지 못해 페이지와, 제작자가 올린 FBX 압축만 보았습니다.

| 항목                                                    | Kenney, Mini Characters 2.0                                                                                                           | KayKit, Adventurers 1.0 (GitHub)                                                                                                                           | Quaternius, Toon Shooter Game Kit                                                 | Quaternius, Ultimate Animated Character Pack                                                                                                                       |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 확인한 방법                                             | 제작자 사이트에서 받은 압축의 GLB 를 열었습니다.                                                                                      | 제작자의 GitHub 저장소에서 GLB 를 받아 열었습니다. itch.io 의 최신판 2.0 은 받지 못했습니다.                                                               | 페이지와 Google Drive 폴더의 파일 목록만 보았습니다. glTF 파일은 받지 못했습니다. | 제작자가 OpenGameArt 에 올린 2019년 압축(FBX)을 three 의 `FBXLoader` 로 열었습니다. glTF 파일은 받지 못했습니다.                                                   |
| 라이선스                                                | 페이지와 압축 안의 `License.txt` 모두 CC0 입니다.                                                                                     | 저장소의 `LICENSE.txt` 는 CC0 입니다. itch.io 페이지도 CC0 이지만 "수정하지 않은 사본을 되팔거나 자기 것이라 주장하지 말아 달라"는 부탁이 덧붙어 있습니다. | 페이지는 CC0 입니다. 파일 안의 라이선스는 확인하지 못했습니다.                    | 페이지와 OpenGameArt 페이지는 CC0 입니다. 받은 압축에는 라이선스 파일이 없습니다. 사이트의 License 메뉴는 2026-08-28 부터 재배포를 막는 QAL 1.0 으로 바뀌었습니다. |
| 형식                                                    | GLB(FBX, OBJ 도 있음). 텍스처 `colormap.png` 는 GLB 밖의 `Textures/` 폴더를 가리키므로 함께 옮겨야 합니다.                            | GLB(텍스처 내장). FBX 도 있습니다.                                                                                                                         | Drive 의 `Characters/glTF` 에 `.gltf` 3개(Soldier, Hazmat, Enemy)가 있습니다.     | 받은 2019년 압축은 FBX, OBJ, Blend 뿐입니다. Drive 에는 `.gltf` 53개가 든 glTF 폴더가 있습니다.                                                                    |
| 서 있기와 걷기 클립                                     | `idle`(1.33초), `walk`(0.67초). 모델과 같은 파일에 클립 32개가 들어 있습니다.                                                         | `Idle`(1.07초), `Walking_A`(1.07초). `Walking_B`, `Walking_C`, `Unarmed_Idle` 도 있습니다. 모델과 같은 파일에 클립 76개가 들어 있습니다.                   | 페이지에 "17 animations" 라고만 있고, 이름은 확인하지 못했습니다.                 | FBX 에는 `CharacterArmature\|Idle`(4.17초), `CharacterArmature\|Walk`(1.25초)를 포함해 11개가 있습니다. glTF 의 이름은 확인하지 못했습니다.                        |
| 걷기의 이동                                             | 제자리 걷기입니다. 뿌리 뼈는 위아래로만 0.05 움직입니다.                                                                              | 제자리 걷기입니다. `root` 는 움직이지 않고 `hips` 가 위아래로만 움직입니다.                                                                                | 확인하지 못했습니다.                                                              | 확인하지 못했습니다.                                                                                                                                               |
| 서 있을 때의 키 × 폭 × 깊이 (파일의 단위)               | `male-a` 0.68 × 0.73 × 0.37. 캐릭터 20명의 키는 0.66~0.85 입니다. 폭은 옆으로 벌린 팔까지입니다.                                      | `Rogue` 2.17 × 1.32 × 1.02(손에 든 무기 숨김). `Knight` 는 투구까지 2.45, `Mage` 는 모자까지 2.70 입니다.                                                  | 확인하지 못했습니다.                                                              | `Casual_Male` 329 × 128 × 131 (FBX, 센티미터로 보입니다).                                                                                                          |
| 단위                                                    | glTF 규격대로 미터로 읽으면 0.7~0.8 m 크기의 장난감입니다.                                                                            | 미터로 읽으면 2.2~2.7 m 이므로 줄여서 써야 합니다.                                                                                                         | 확인하지 못했습니다.                                                              | FBX 는 센티미터로 보이고, glTF 는 확인하지 못했습니다.                                                                                                             |
| 앞을 보는 축                                            | +Z (화면으로 확인)                                                                                                                    | +Z (화면과 발끝 정점의 위치로 확인)                                                                                                                        | 확인하지 못했습니다.                                                              | FBX 를 `FBXLoader` 로 열면 +Z 입니다.                                                                                                                              |
| 팔을 뺀 몸이 들어가는 원의 반지름 ÷ 키 (서 있기와 걷기) | `male-a` 0.37, `male-c` 0.42. 팔까지 넣으면 0.47~0.55 입니다.                                                                         | `Rogue`·`Knight` 0.29, `Mage` 0.41(모자 챙). 팔까지 넣으면 `Rogue` 0.36 입니다.                                                                            | 확인하지 못했습니다.                                                              | 확인하지 못했습니다.                                                                                                                                               |
| 몸이 반지름 0.24 m 안에 들어가는 가장 큰 키             | `male-a` 약 0.65 m                                                                                                                    | `Rogue`·`Knight` 약 0.83 m                                                                                                                                 | 확인하지 못했습니다.                                                              | 확인하지 못했습니다.                                                                                                                                               |
| 재질과 색                                               | 재질 1개(`colormap`). 512×512 팔레트 텍스처에서 색을 가져오며, 캐릭터 20명이 같은 PNG 한 장을 씁니다.                                 | 재질 1개. 캐릭터마다 1024×1024 그라데이션 아틀라스가 GLB 안에 들어 있고, 같은 PNG 가 따로도 있습니다.                                                      | 확인하지 못했습니다.                                                              | FBX 에서 재질 6개(Skin, Shirt, Pants, Belt, Face, Hair), 텍스처 없이 부위마다 단색입니다.                                                                          |
| 파스텔로 바꾸는 가장 간단한 방법                        | `colormap.png` 한 장을 파스텔로 고쳐 바꿉니다. 모든 캐릭터에 한꺼번에 적용됩니다.                                                     | 그 캐릭터의 텍스처 PNG 를 파스텔로 고쳐 불러온 뒤 재질의 `map` 을 바꿉니다.                                                                                | 확인하지 못했습니다.                                                              | 부위마다 재질의 `color` 를 바꿉니다(glTF 의 재질 이름은 확인 필요).                                                                                                |
| 삼각형 수                                               | 690~950                                                                                                                               | 무기를 빼고 4,000~4,800 (파일 전체는 `Knight` 6,952)                                                                                                       | 확인하지 못했습니다.                                                              | 약 6,500 (FBX)                                                                                                                                                     |
| 뼈 개수                                                 | 7 (`root`, `leg-left`, `leg-right`, `torso`, `arm-left`, `arm-right`, `head`)                                                         | 41 (IK 와 발 조절용 뼈 포함)                                                                                                                               | 확인하지 못했습니다.                                                              | 23 (FBX)                                                                                                                                                           |
| 파일 크기                                               | GLB 236~282 KB, `colormap.png` 11 KB                                                                                                  | GLB 3.6 MB (클립 76개 포함)                                                                                                                                | 확인하지 못했습니다.                                                              | FBX 1.5~1.7 MB                                                                                                                                                     |
| 화풍                                                    | 모서리를 깎은 상자를 쌓은 모양입니다. 면이 평평하고, 팔을 옆으로 벌리고 섭니다. 경찰, 작업자, 로봇, 좀비 같은 일상복 사람이 많습니다. | 머리와 몸이 둥글고 음영이 부드럽습니다. 기사, 마법사, 도적 같은 판타지 복장이고, 손에 무기를 듭니다.                                                       | 미리 보기에서는 몸이 둥근 캡슐 모양이고, 군인과 방호복 차림입니다.                | 미리 보기에서는 각진 저폴리이고, 얼굴이 검고 눈만 흽니다.                                                                                                          |
| 공식 미리 보기                                          | https://kenney.nl/media/pages/assets/mini-characters/357d1a9452-1794046878/preview.png                                                | https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/addons/kaykit_character_pack_adventures/contents.png        | https://quaternius.com/assets/images/fullres/toonshootergamekit2.jpg              | https://quaternius.com/assets/images/fullres/ultimateanimatedcharacter.jpg                                                                                         |

반지름 ÷ 키는, 캐릭터를 원점에 세우고 서 있기와 걷기 클립을 각각 16번씩 멈춰 세운 자세에서, 세로축으로부터 가장 먼 정점까지의 거리를 서 있을 때의 키로 나눈 값입니다. 팔에 가장 크게 묶인 정점과 손에 든 무기는 뺐습니다. 이 값에 원하는 키를 곱하면, 팔을 뺀 몸이 부딪힘 원 안에 들어가는 `CHARACTER_RADIUS` 가 나옵니다.

### 살펴보고 뺀 팩

- Kenney, Blocky Characters 2.0: CC0 이고 GLB 에 `idle`, `walk` 가 있지만, 뼈 없이 상자 6개(삼각형 72개)를 노드째 움직이고 빛을 받지 않는 재질(`KHR_materials_unlit`)을 씁니다. 둥근 장난감 화풍과 방의 빛에 맞지 않습니다.
- Kenney, Animated Characters Protagonists 1.2: CC0 이고 GLB 이지만, 클립이 `idle.glb`, `walk.glb` 처럼 따로 나뉘고, 사람 비율(키 3.7)이며, 피부 텍스처가 GLB 밖의 PNG 입니다. 장난감 같은 화풍과 거리가 멉니다.
- KayKit, Adventurers 2.0 (itch.io): 내려받지 못해 페이지만 보았습니다. 캐릭터 5명(EXTRA 3명 별도), "기본 이동 애니메이션 포함", 나머지는 별도의 무료 팩 KayKit Character Animations(161개, `Rig_Medium`, `Rig_Large`, FBX 와 glTF, CC0)로 붙인다고 적혀 있습니다. 1.0 과 파일 구조가 다를 수 있습니다.
- Quaternius, Ultimate Modular Men과 Ultimate Modular Women: CC0(Men 의 `License.txt` 확인)이고 glTF 에 애니메이션 24개가 있지만, 실제 사람에 가까운 비율이라 장난감 같은 화풍에 맞지 않습니다.
- Quaternius, Universal Base Characters: 사람 비율이고 평균 삼각형 13,000개이며, 애니메이션은 별도 팩(Universal Animation Library)입니다.
- Quaternius, Characters - Fantasy Races: 라이선스가 CC0 가 아니라 QAL 입니다.
- Mixamo: CC0 가 아니므로 뺐습니다.

### 모든 후보에 같은 것: three 0.187 과 fiber 9.8.2 에서 불러오고 재생하기

- 불러오기: `GLTFLoader` 는 `three/addons/loaders/GLTFLoader.js` 에서 가져옵니다. 결과의 `scene` 이 모델이고 `animations` 가 `AnimationClip` 배열입니다. 새 의존성은 필요 없습니다.
- 재생: 캐릭터마다 `new AnimationMixer(root)` 를 만들고, `mixer.clipAction(clip)` 으로 얻은 동작을 `play()` 한 뒤 매 프레임 `mixer.update(delta)` 를 부릅니다. `clipAction` 은 같은 클립과 뿌리에 대해 늘 같은 동작을 돌려줍니다.
- 서 있기와 걷기 사이: `from.crossFadeTo(to, duration, warp)` 는 `from` 을 서서히 끄고(`fadeOut`) `to` 를 서서히 켭니다(`fadeIn`). three 의 공식 예제는 바꾸기 전에 들어올 동작을 `enabled = true`, `setEffectiveTimeScale(1)`, `setEffectiveWeight(1)`, `time = 0` 으로 맞춥니다. `warp` 를 켜면 바뀌는 동안 두 클립의 재생 속도를 길이 비율로 늘이고 줄입니다. Kenney 처럼 두 클립 길이가 다르면(1.33초와 0.67초) 그 효과가 보입니다.
- 복제: 뼈가 있는 모델은 `SkeletonUtils.clone` 으로 복제해야 합니다. 가져오는 경로는 `three/addons/utils/SkeletonUtils.js` 입니다. 이 함수는 뼈를 함께 복제하고 `SkinnedMesh` 를 새 뼈에 다시 묶습니다. 그냥 `Object3D.clone()` 을 쓰면 `SkinnedMesh.copy` 가 원본의 `skeleton` 을 그대로 가리키므로, 복제본이 원본의 뼈를 따라 움직입니다. 작업 중에 Kenney 와 KayKit 모델을 둘씩 복제해 하나는 서 있기, 하나는 걷기를 따로 재생해 보았고, 오류 없이 각자 움직였습니다.
- 재질: `SkeletonUtils.clone` 은 지오메트리와 재질을 복제하지 않고 같은 것을 가리킵니다. `GLTFLoader` 도 glTF 재질 하나당 three 재질 하나를 만들어 나눠 씁니다. 그래서 캐릭터마다 색을 따로 바꾸려면 그 캐릭터의 메시마다 `material.clone()` 으로 재질을 복제해야 합니다. 복제한 한쪽만 색을 바꿔 보았고, 다른 쪽은 그대로였습니다. 지금은 캐릭터가 모두 같은 기본 모습이므로, 파스텔 색 하나를 원본 재질에 적용하면 복제할 필요가 없습니다.
- 텍스처를 바꿀 때: `GLTFLoader` 는 glTF 텍스처에 `flipY = false` 를 주고 기본 색 텍스처를 `SRGBColorSpace` 로 둡니다. 따로 불러온 파스텔 텍스처로 `map` 을 바꿀 때도 같이 맞춰야 합니다.
- fiber 의 `useLoader(GLTFLoader, url)`: 불러오는 동안 컴포넌트를 멈추므로(suspend) `Suspense` 로 감싸야 합니다. 불러온 결과는 주소를 키로 캐시되어, 같은 주소를 쓰는 모든 곳이 같은 객체를 받습니다. 결과에 `scene` 이 있으면 `nodes` 와 `materials` 를 덧붙여 줍니다. 문서는 캐시된 에셋을 바꾸거나 버리는 일을 조심하라고 경고합니다.
- fiber 의 `primitive`: three 의 객체는 장면에 한 번만 넣을 수 있으므로, 같은 `gltf.scene` 을 네 번 넣으면 앞의 것이 빠집니다. 다시 쓰려면 먼저 복제해야 하고, `primitive` 는 내려갈 때 객체를 버리지 않습니다. 그러므로 캐릭터 네 명은 `useLoader` 로 한 번 불러온 뒤, 캐릭터마다 `SkeletonUtils.clone` 한 장면과 자기 `AnimationMixer` 를 두고 `useFrame` 에서 갱신하는 방식이 됩니다.

## 결정

KayKit Adventurers 1.0 의 `Rogue` 를 쓰고, 망토(`Rogue_Cape`)와 손에 든 무기는 쓰지 않습니다. 고른 이유는 다음과 같습니다.

- 화풍: 열어 본 후보 가운데 머리와 몸의 모서리가 가장 둥글고 음영이 부드러워서, 둥근 상자로 지은 지금의 방과 가장 가깝습니다. Kenney Mini Characters 는 장난감 같지만 모서리를 깎은 상자 모양입니다.
- 부딪힘: 팔을 뺀 몸의 반지름이 키의 0.29 배로, Kenney(0.37~0.42 배)보다 가늘어서 칸의 절반보다 작은 원에 더 큰 키로 들어갑니다. `Mage` 는 모자 챙 때문에 0.41 배입니다.
- 모습: `Rogue` 는 갑옷이나 큰 모자 없이 웃옷과 망토 차림이라, `Knight`, `Mage`, `Barbarian` 보다 판타지 느낌이 덜합니다.
- 클립: 서 있기(`Idle`)와 걷기(`Walking_A`)가 모델과 같은 GLB 에 있고, 둘 다 제자리 동작입니다.
- 받기: 제작자의 GitHub 에서 직접 받을 수 있고, 저장소의 라이선스 파일이 CC0 입니다.

알아 둘 점:

- 판타지 복장(망토, 단검, 석궁)입니다. 손에 든 무기는 손의 뼈(`handslot.l`, `handslot.r`) 아래에 붙은 메시이고, 망토도 뼈대에 묶이지 않은 메시입니다. 아래 "다듬은 파일"처럼 파일에서 지웠습니다.
- 받은 GLB 는 3.6 MB 이고, 대부분이 클립 76개의 데이터(JSON 약 2.0 MB, 키프레임 약 1.3 MB)입니다.
- GitHub 판은 2023년의 1.0 입니다. itch.io 의 최신판 2.0 은 받아 보지 못했습니다.
- 집에 어울리는 일상복 사람이 중요하다면 Kenney Mini Characters 가 다음 후보입니다. 파일이 작고(GLB 약 250 KB), `sit`, `emote-yes` 같은 클립도 있지만, 팔을 옆으로 벌린 모양이라 같은 반지름에서 키가 더 작아야 합니다.
- Quaternius Toon Shooter 의 캐릭터도 미리 보기로는 둥글지만, 파일을 열어 보지 못해 비교하지 못했습니다.

다듬은 파일:

받은 `Rogue.glb`(SHA-256 `e825437cd4d2ee9c1960b517a74a69101e33eb409ae7fa8cedc7134a998fbb7d`, 3,616,284 바이트)를 표준 라이브러리만 쓰는 Python 스크립트로 한 번 다듬었습니다. 캐릭터 꾸미기(#66)에서 모델이 바뀔 수 있어서 스크립트는 커밋하지 않았고, 한 일을 여기에 적습니다.

- 클립은 `Idle`, `Walking_A` 두 개만 남기고 나머지 74개를 지웠습니다.
- 무기 메시 다섯 개(`Knife_Offhand`, `1H_Crossbow`, `2H_Crossbow`, `Knife`, `Throwable`)와 망토(`Rogue_Cape`)는 노드에서 메시를 떼어 냈습니다. 뼈 계층이 바뀌지 않도록 노드 자체는 남겼습니다.
- 쓰지 않게 된 메시, 접근자, 버퍼 뷰를 지우고 바이너리를 다시 묶었습니다.
- 텍스처 `rogue_texture` 의 모든 픽셀에 파스텔 색을 입혔습니다. 색 값을 0~1 로 볼 때, 먼저 밝기(`0.299r + 0.587g + 0.114b`) 쪽으로 차이의 0.12 만큼 옮겨 채도를 낮추고, 다시 흰색 쪽으로 남은 거리의 0.2 만큼 옮겼습니다. 프로토타입의 "파스텔 정도" 0.4 와 같은 식입니다. 재질의 `color` 에 파스텔 색을 곱하면 피부까지 한 색으로 물들기 때문에 텍스처 자체를 고쳤습니다. PNG 에는 IHDR, IDAT, IEND 만 남겼습니다(원본의 pHYs 는 뺐습니다).
- 결과는 345,128 바이트입니다. three 0.187 의 `GLTFLoader` 로 원본과 나란히 불러와서, 두 클립의 길이, 서 있기 자세의 경계 상자, 보이는 메시 여섯 개가 같고, 원본에 실행 중에 같은 식으로 파스텔을 입힌 모습과 똑같이 보이는 것을 확인했습니다.

코드에 옮긴 것(수치는 코드에만 둡니다):

1. 크기: 서 있는 자세에서 뼈의 움직임을 반영한 경계 상자로 모델의 키를 재고, `CHARACTER_HEIGHT` 에 맞춰 줄입니다(`packages/room-scene/src/character.tsx`).
2. 부딪힘: `CHARACTER_RADIUS` 는 `CHARACTER_HEIGHT` 의 키에서 팔을 뺀 몸이 서 있기와 걷기 동안 들어오는 원으로 정했습니다(`packages/room-rules/src/measurements.ts`). 반지름과 키의 비율은 위 "비교" 표에 있습니다. 걸을 때 흔드는 팔은 이 원 밖으로 나가므로, 벽에 붙어 걸으면 손이 조금 벽에 묻힐 수 있습니다.
3. 방향: 모델이 +Z 를 보므로, 이동 방향 `(dx, dz)` 로 돌릴 때 y 축 회전은 `atan2(dx, dz)` 입니다.
4. 걷기 클립의 빠르기: 걷기는 제자리 동작이라 위치는 코드가 옮깁니다. 프로토타입에서 걷는 속도와 걷기 클립의 재생 배율을 함께 조절해 볼 수 있게 했고, 사용자가 원래 빠르기를 그대로 쓰기로 정해서 재생 배율을 바꾸지 않습니다.

## 확인한 자료

**Kenney, "Mini Characters" 페이지와 받은 압축**
https://kenney.nl/assets/mini-characters

- 종류: 제작자의 공식 페이지와, 그 페이지에서 받은 압축 파일(`kenney_mini-characters.zip`, 4.0 MB)입니다.
- 내용: 페이지에는 3D, Animation, 파일 40개, 라이선스 Creative Commons CC0, 업데이트 "2.0 More characters and accessories" 가 있습니다. 압축 안의 `License.txt` 는 "Mini Characters (2.0) … License: (Creative Commons Zero, CC0)" 이고, Kenney 를 밝히는 것은 의무가 아니라고 적혀 있습니다. `Models/GLB format/` 에 캐릭터 20명과 보조기구, 무기 GLB 가 있고, 모두 `Textures/colormap.png` 를 바깥 파일로 가리킵니다. 각 GLB 에는 클립 32개(`static`, `idle`, `walk`, `sprint`, `jump`, `sit`, `emote-yes`, `interact-right` 등)와 뼈 7개, 재질 1개가 있습니다.
- 근거가 된 결정: 비교의 Kenney 열 전체(라이선스, 형식, 클립, 크기, 앞 방향, 재질, 규모, 화풍, 미리 보기).
- 믿을 만한 정도: 1차 자료이고 파일을 직접 열었습니다. 크기와 앞 방향은 three 0.187 로 불러와 화면으로도 확인했습니다.

**Kenney, "Blocky Characters" 와 "Animated Characters Protagonists" 페이지와 받은 압축**
https://kenney.nl/assets/blocky-characters, https://kenney.nl/assets/animated-characters-protagonists

- 종류: 제작자의 공식 페이지와 받은 압축 파일입니다.
- 내용: 두 팩 모두 페이지와 `License.txt` 가 CC0 입니다. Blocky Characters 2.0 은 GLB 에 클립 27개(`idle`, `walk` 포함)가 있지만 뼈가 없고 재질이 `KHR_materials_unlit` 입니다. Protagonists 1.2 는 모델 GLB 4개와 클립 GLB 10개(`idle.glb`, `walk.glb` 등)가 나뉘어 있고, 뼈 45개, 키 3.7, 피부 텍스처는 `Skins/*.png` 로 따로 있습니다.
- 근거가 된 결정: "살펴보고 뺀 팩"의 Kenney 두 줄.
- 믿을 만한 정도: 1차 자료이고 파일을 직접 열었습니다.

**KayKit, "KayKit-Character-Pack-Adventures-1.0" GitHub 저장소**
https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0

- 종류: 제작자(Kay Lousberg)의 GitHub 저장소입니다. 마지막 push 는 2023-09-16 입니다.
- 내용: `LICENSE.txt` 는 "KayKit : Adventurers Character Pack (1.0) … License: (Creative Commons Zero, CC0)" 입니다. README 는 캐릭터 4명(EXTRA 2명 별도), 애니메이션 75개, 액세서리 25개 이상, 1024×1024 그라데이션 아틀라스 한 장, FBX 와 GLTF 를 적습니다. `Characters/gltf/` 에 `Barbarian`, `Knight`, `Mage`, `Rogue`, `Rogue_Hooded` GLB 가 있고, 각각 클립 76개, 뼈 41개, 재질 1개, 내장 텍스처 1장이며, 무기와 방패가 손의 뼈 아래에 보이는 상태로 붙어 있습니다. 미리 보기는 `contents.png` 입니다.
- 근거가 된 결정: 비교의 KayKit 열 전체와 결정.
- 믿을 만한 정도: 1차 자료이고 파일을 직접 열었습니다. 다만 itch.io 의 최신판(2.0)과 다른 옛 판입니다.

**KayKit, "Character Pack : Adventurers" 와 "Character Animations" itch.io 페이지**
https://kaylousberg.itch.io/kaykit-adventurers, https://kaylousberg.itch.io/kaykit-character-animations

- 종류: 제작자의 판매 페이지입니다. 파일은 받지 못했습니다.
- 내용: Adventurers 는 무료판 2.0(12 MB)이고 "Updated 3 days ago", 캐릭터 5명(EXTRA 3명 별도), "Basic movement animations included", 라이선스는 Creative Commons Zero v1.0 Universal 이며 "please don't resell unmodified copies or claim them as your own" 이라는 부탁이 있습니다. Character Animations 1.1 은 애니메이션 161개를 `Rig_Medium` 과 `Rig_Large` 로 나누어 FBX 와 GLTF 로 주며 CC0 입니다.
- 근거가 된 결정: 비교의 KayKit 라이선스 행, "살펴보고 뺀 팩"의 KayKit 2.0 줄, 결정의 "알아 둘 점".
- 믿을 만한 정도: 1차 자료이지만 페이지의 글만 보았습니다.

**Quaternius, 팩 페이지와 License 페이지**
https://quaternius.com/packs/toonshootergamekit.html, https://quaternius.com/packs/ultimatedanimatedcharacter.html, https://quaternius.com/packs/ultimatemodularcharacters.html, https://quaternius.com/packs/ultimatemodularwomen.html, https://quaternius.com/packs/universalbasecharacters.html, https://quaternius.com/packs/charactersfantasyraces.html, https://quaternius.com/license.html

- 종류: 제작자의 공식 사이트입니다.
- 내용: Toon Shooter Game Kit(2022-12)는 모델 74개, FBX·OBJ·Blend·glTF, CC0, "characters with 17 animations" 입니다. Ultimate Animated Character Pack(2019-11)은 모델 52개, CC0, 글에는 FBX·OBJ·Blend 만 적혀 있습니다. Ultimate Modular Men 과 Women(2022-02)은 CC0, 애니메이션 24개, glTF 포함입니다. Universal Base Characters(2025-08)는 사람 비율, 평균 삼각형 13,000개, Universal Animation Library 와 호환이라고 적습니다. Characters - Fantasy Races 는 License 칸이 QAL 입니다. License 페이지는 "Quaternius Asset License (QAL) v1.0, Last updated: 8/28/2026" 으로, 결과물에 쓰는 것은 허락하지만 에셋 자체를 재배포하는 것은 막고, 바뀐 조건은 이미 받은 에셋에 거슬러 적용하지 않는다고 적습니다. 각 팩의 Download 는 Google Drive 폴더로 이어집니다.
- 근거가 된 결정: 비교의 Quaternius 두 열(라이선스, 형식, 클립 수, 화풍, 미리 보기), "살펴보고 뺀 팩"의 Quaternius 줄.
- 믿을 만한 정도: 1차 자료이지만 glTF 파일은 열지 못했습니다. 사이트 전체 라이선스(QAL)와 팩 페이지의 표시(CC0)가 다르므로, 받을 때 그 팩 페이지의 표시를 다시 확인해야 합니다.

**Quaternius, 팩의 Google Drive 폴더 목록**
https://drive.google.com/drive/folders/1-BDs_EIyd6uiF2XuoyiZEcqnMQIJrE0C, https://drive.google.com/drive/folders/1sNi1AfenfPRrvRt5yfaj5QMMd6KKcUJ5, https://drive.google.com/drive/folders/1USAAquX2JJWuA2m6zol0KUkFe3UkZ8zX

- 종류: 제작자의 팩 페이지가 Download 로 연결하는 공유 폴더입니다.
- 내용: Toon Shooter 의 `Characters/glTF` 에 `Character_Enemy.gltf`, `Character_Hazmat.gltf`, `Character_Soldier.gltf` 가 있고, 최상위 폴더에는 라이선스 파일이 없습니다. Ultimate Animated Character Pack 에는 glTF 폴더(`.gltf` 53개)와 `License.txt` 가 있습니다. Ultimate Modular Men 의 `License.txt` 는 한 번 받아서 "Ultimate Modular Males by @Quaternius … License: CC0 1.0 Universal (CC0 1.0) Public Domain Dedication" 임을 확인했습니다.
- 근거가 된 결정: 비교의 Quaternius 형식 행, "살펴보고 뺀 팩"의 Modular Men 줄.
- 믿을 만한 정도: 폴더 목록과 라이선스 파일 하나만 확인했습니다. 다른 파일은 아래에 적은 이유로 받지 못했습니다.

**OpenGameArt, quaternius 가 올린 "Animated Characters Pack"**
https://opengameart.org/content/animated-characters-pack

- 종류: 제작자 계정(quaternius)이 올린 페이지와 압축(`ultimate_animated_character_pack_by_quaternius.zip`, 48 MB, 2021-06-19 수정)입니다.
- 내용: 페이지의 라이선스는 CC0 입니다. 압축에는 `Ultimate Animated Character Pack - Nov 2019/` 아래 Blends, FBX, OBJ 와 Preview.png 만 있고, glTF 와 라이선스 파일은 없습니다. `Casual_Male.fbx`, `Casual_Female.fbx` 를 three 0.187 의 `FBXLoader` 로 열어 클립 11개(`CharacterArmature|Idle`, `CharacterArmature|Walk` 등), 뼈 23개, 삼각형 약 6,500개, 재질 6개(텍스처 없음), 키 329(센티미터로 보임), 앞 방향 +Z 를 확인했습니다. 재질의 색은 `FBXLoader` 로 읽으면 거의 검게 나와서 확인하지 못했습니다.
- 근거가 된 결정: 비교의 Ultimate Animated Character Pack 열(클립, 크기, 재질, 규모).
- 믿을 만한 정도: 제작자가 올린 1차 파일이지만 FBX 라서, 이 프로젝트가 쓸 glTF 판의 단위와 클립 이름은 다를 수 있습니다.

**Khronos, "glTF 2.0 Specification"**
https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc

- 종류: 형식의 공식 규격입니다.
- 내용: glTF 는 오른손 좌표계이고 +Y 가 위이며, 에셋의 앞은 +Z, 왼쪽은 +X 를 봅니다. 모든 길이의 단위는 미터입니다.
- 근거가 된 결정: 비교의 단위와 앞을 보는 축 행.
- 믿을 만한 정도: 규격 원문입니다. 다만 에셋이 미터로 실제 크기를 지키는지는 제작자에 따라 다르므로 크기는 직접 쟀습니다.

**three.js r187 소스: `GLTFLoader.js`, `SkeletonUtils.js`, `AnimationAction.js`, `AnimationMixer.js`, `SkinnedMesh.js`, `Mesh.js`**
https://github.com/mrdoob/three.js/tree/r187 (저장소에 설치된 `three@0.187.0` 패키지의 같은 파일을 읽었습니다)

- 종류: 라이브러리 소스와 그 안의 문서 주석입니다.
- 내용: `GLTFLoader` 의 가져오는 경로는 `three/addons/loaders/GLTFLoader.js` 이고, 뼈가 있는 메시는 `mesh.bind(skeleton, identity)` 로 묶으며, 재질은 glTF 재질 번호마다 하나를 만들어 캐시하고, 텍스처에 `flipY = false` 를, 기본 색 텍스처에 `SRGBColorSpace` 를 줍니다. `SkeletonUtils.clone` 의 주석은 "Bones are also cloned … Other data, like geometries and materials, are reused by reference." 입니다. `SkinnedMesh.copy` 는 `this.skeleton = source.skeleton`, `Mesh.copy` 는 같은 재질을 가리킵니다. `AnimationAction.crossFadeTo` 는 `fadeInAction.crossFadeFrom(this, duration, warp)` 이고, `crossFadeFrom` 은 상대를 `fadeOut`, 자신을 `fadeIn` 하며 `warp` 일 때 두 클립 길이의 비율로 재생 속도를 바꿉니다. `AnimationMixer` 의 주석은 따로 움직이는 물체마다 믹서를 하나씩 쓸 수 있다고 적습니다.
- 근거가 된 결정: 비교의 "three 0.187 과 fiber 9.8.2 에서 불러오고 재생하기" 전체, 결정의 파스텔 색 단계.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 소스입니다.

**three.js r187 예제: "webgl_animation_skinning_blending" 와 "webgl_animation_multiple"**
https://github.com/mrdoob/three.js/blob/r187/examples/webgl_animation_skinning_blending.html, https://github.com/mrdoob/three.js/blob/r187/examples/webgl_animation_multiple.html

- 종류: three.js 의 공식 예제입니다.
- 내용: 앞의 예제는 서 있기, 걷기, 달리기를 `crossFadeTo(endAction, duration, true)` 로 바꾸고, 그 전에 들어올 동작을 `enabled = true`, `setEffectiveTimeScale(1)`, `setEffectiveWeight(1)`, `time = 0` 으로 맞춥니다. 주석은 `crossFadeTo` 가 나가는 동작을 끄고 그 재생 속도를 바꾸기 때문이라고 설명합니다. 걷기에서 바꿀 때는 걷기 클립이 한 바퀴 끝나는 `loop` 이벤트를 기다립니다. 뒤의 예제는 `SkeletonUtils.clone` 으로 모델을 셋 복제해 각자 `AnimationMixer` 로 다른 클립을 재생합니다.
- 근거가 된 결정: 비교의 "서 있기와 걷기 사이", "복제" 항목.
- 믿을 만한 정도: 같은 버전의 공식 예제입니다.

**React Three Fiber v9.8.2 문서와 소스: `docs/API/hooks.mdx`, `docs/API/objects.mdx`**
https://github.com/pmndrs/react-three-fiber/blob/v9.8.2/docs/API/hooks.mdx, https://github.com/pmndrs/react-three-fiber/blob/v9.8.2/docs/API/objects.mdx

- 종류: 라이브러리의 공식 문서(태그 v9.8.2)와, 저장소에 설치된 `@react-three/fiber@9.8.2` 의 `useLoader` 소스입니다.
- 내용: `useLoader` 는 Suspense 로 멈추고, "Assets loaded with useLoader are cached by default. The urls given serve as cache-keys." 이며, 캐시된 에셋을 바꾸거나 버리는 것을 조심하라고 경고합니다. 결과에 `scene` 이 있으면 `{ nodes, materials }` 를 만듭니다. 소스에서는 로더를 생성자마다 하나만 만들어 다시 쓰고, `[loader, url]` 을 키로 캐시합니다. `primitive` 절은 같은 객체를 두 번 넣지 말고, 다시 쓰려면 먼저 복제하라고 하며, `primitive` 는 내려갈 때 객체를 버리지 않는다고 적습니다. `useFrame` 은 매 프레임 직전에 `delta`(초)와 함께 불립니다.
- 근거가 된 결정: 비교의 fiber 두 항목.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 문서와 소스입니다.

## 확인하지 못해 근거로 쓰지 않은 자료

- Quaternius 의 glTF 파일(Toon Shooter 의 `Character_Soldier.gltf` 등, Ultimate Animated Character Pack 의 `Casual_Male.gltf` 등, Ultimate Modular Men 의 `Casual_Hoodie.gltf` 등): Google Drive 가 여러 차례 시도에 모두 "Quota exceeded"(최근에 너무 많은 사람이 받았다는 안내)를 돌려주어 받지 못했습니다. 그래서 Quaternius 후보의 glTF 단위, 클립 이름, 재질, 크기, 앞 방향은 비교 표에 "확인하지 못했습니다" 로 두었습니다. 사용자가 브라우저로 직접 받으면 같은 방법으로 비교할 수 있습니다.
- KayKit Adventurers 2.0 과 Character Animations 1.1 의 파일(itch.io): 무료 내려받기가 구매 페이지를 거치는 방식이라 자동으로 받지 못했습니다. 2.0 이 1.0 과 크기, 뼈, 클립 구성이 같은지는 확인하지 못했습니다.
- Quaternius Ultimate Animated Character Pack 과 Ultimate Modular Women 의 `License.txt`(Google Drive): 같은 이유로 받지 못했습니다.
- Adobe, "Mixamo FAQ"(https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html): HTTP 403 으로 열리지 않았습니다. Mixamo 를 뺀 이유는 CC0 가 아니라는 점 하나이고, 이용 조건의 세부는 확인하지 못했습니다.
