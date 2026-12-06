# 캐릭터 제작 과정 근거 자료

3D 게임 캐릭터를 만들 때 업계에서 흔히 따르는 작업 순서(파이프라인, pipeline)를 조사한 자료입니다. 대상은 three.js가 glTF로 불러와 서 있고 걷는, 스타일라이즈드 화풍(ADR 0009)의 캐릭터입니다. 3D 제작을 처음 보는 웹 개발자가 읽을 수 있도록, 단계마다 무엇을 하는지, 왜 그 순서인지, 결과물이 무엇인지를 적었습니다. 마지막에는 `blender/character.py`가 지금 어느 단계까지 왔는지를 대입했습니다.

2026-12-06에 조사했습니다. 확인한 방법은 다음과 같습니다.

- Blender 매뉴얼: docs.blender.org가 자동으로 열리지 않아(HTTP 403), 이 컴퓨터에 설치된 Blender MCP 패키지(`blmcp/data/manual/`)의 매뉴얼 RST를 읽었습니다. 주소는 같은 경로의 docs.blender.org 주소로 적었습니다.
- Blender의 glTF 내보내기: Blender 5.3에 든 `io_scene_gltf2`(5.3.43)의 소스에서 옵션의 기본값과 동작을 읽었습니다.
- three.js: 저장소에 설치된 `three@0.187.0`의 소스를 읽었습니다.
- glTF: KhronosGroup/glTF 저장소 main의 `Specification.adoc`을 받아 읽었습니다.
- 작업 방식: Epic Games와 Unity의 공식 문서, GDC Vault의 발표 소개, 개발자가 직접 쓴 Game Developer 글, Godot 공식 블로그의 Blender Studio 인터뷰를 열어 읽었습니다. Blender Studio의 파이프라인 문서는 studio.blender.org와 projects.blender.org가 자동으로 열리지 않아, 같은 저장소의 GitHub 사본(2023년 7월 보관)에서 읽었습니다.
- 이 저장소: `packages/room-scene/src/models/rogue.glb`의 JSON을 Python으로 읽었고, 열린 Blender에서 `Dummy_1.6m`의 메시, 뼈, 무게, 재질을 읽기만 하는 코드로 확인했습니다.

자료마다 번호를 붙였고, 본문의 "(자료 N)"은 아래 "확인한 자료"의 번호입니다. 근거 없이 적은 판단에는 "판단"이라고 밝혔습니다.

## 1. 전체 흐름

### 한눈에 보기

```text
단계                                결과물
──────────────────────────────────  ──────────────────────────────────
 1  콘셉트 아트, 3면도              정면, 옆면, 뒷면 그림과 색
      │
      ▼
 2  블록아웃                        기본 도형으로 잡은 대략의 덩어리
      │
      ├──────────────────┐
      │                  │ 사실적인 캐릭터에서 흔한 길
      │                  ▼
      │             3  스컬프팅     면이 아주 많은 하이폴리 모델
      │                  │
      ▼                  ▼
 4  로우폴리 모델링  또는  리토폴로지
                                    움직이기 좋은 면 흐름의 로우폴리 메시
      │
      ▼
 5  UV 펼치기                       메시 표면을 펼친 2D 좌표(UV 맵)
      │
      ▼
 6  베이킹                          노멀 맵, AO 맵 같은 텍스처
      │
      ▼
 7  텍스처링                        색 텍스처와 재질
      │
      ▼
 8  리깅                            뼈대(아마추어)
      │
      ▼
 9  스키닝(웨이트 페인팅)           정점마다 따라갈 뼈와 무게
      │
      ▼
10  애니메이션                      Idle, Walk 같은 동작 클립
      │
      ▼
11  내보내기, 엔진에서 확인         .glb 파일, 앱에서 움직이는 모습
      │
      ▼
12  LOD(필요할 때)                  멀리서 쓸 가벼운 모델
```

- 5~7(표면)과 8~9(뼈대)는 같은 로우폴리 메시를 두고 나란히 진행할 수 있습니다. Blender Studio는 모델링, 리깅, 셰이딩 파일을 따로 두고 나중에 합칩니다(자료 9).
- 11에서 문제가 보이면 앞 단계로 돌아갑니다. 흐름은 한 방향이 아니라 되풀이됩니다.

### 1) 콘셉트 아트(concept art)와 3면도(model sheet, turnaround)

- 하는 일: 캐릭터의 모습과 색을 그림으로 먼저 정합니다. 3면도는 같은 캐릭터를 정면, 옆면, 뒷면처럼 여러 방향에서 같은 크기로 그린 그림입니다.
- 왜 먼저 하는가: 3D 모델은 이 그림을 바탕에 깔고 만듭니다. Autodesk의 Maya 안내는 정면과 옆면 그림을 직교 시점에 깔고 그 그림으로 모델의 실루엣과 선을 정한다고 적습니다("to define the silhouette and character lines of your model"). 두 그림은 맞춰 그려서 높이가 같아야 한다고도 적습니다("the two views are aligned and the height of each image is identical", 자료 20). Blender 매뉴얼도 엠프티(empty)에 그림을 띄워 모델링의 바탕("blueprints or character sheets to model from")으로 쓴다고 적습니다(자료 1).
- 결과물: 정면, 옆면(흔히 뒷면도) 그림과 색 견본입니다.
- 한계: "turnaround"와 "model sheet"라는 말을 정의한 도구 회사나 스튜디오의 1차 자료는 찾지 못했습니다.

### 2) 블록아웃(blockout)

- 하는 일: 공, 상자, 기둥 같은 기본 도형으로 대략의 덩어리와 비율을 잡습니다. Blender 매뉴얼은 메시 모델링이 "roughly blocking out the shape using primitives"로 시작해 세부를 더해 간다고 적습니다(자료 1). 조각 모드의 Clay Strips 붓도 "Block out broad shapes and build up volumes before refining them further"라고 소개합니다(자료 1).
- 왜 이 순서인가: 세부가 없을 때는 비율을 싸게 바꿔 볼 수 있기 때문입니다(판단). ADR 0010이 2.5·4·6등신 더미를 나란히 놓고 고른 일이 이 단계에 해당합니다.
- 결과물: 덩어리로 된 대략의 모델입니다.

### 3) 스컬프팅(sculpting)과 하이폴리(high poly)

- 하는 일: 점토를 빚듯이 붓으로 표면을 밀고 당겨 주름, 근육, 옷의 결 같은 세부를 만듭니다. Blender 매뉴얼은 조각 모드가 점, 선, 면 대신 "brushes"로 모양을 바꾸는 방식이라고 적습니다(자료 1). 이렇게 만든 모델은 면이 아주 많아서 하이폴리라고 부릅니다.
- 왜 이 순서인가: 하이폴리는 게임에서 그대로 쓰기에는 무겁습니다. 그래서 다음 단계에서 가벼운 로우폴리를 따로 만들고, 6단계에서 하이폴리의 세부를 텍스처로 옮깁니다. Blender 매뉴얼은 이 옮기기가 "essential for workflows where high-resolution sculpting data is transferred to low-resolution meshes for rendering or game engines"라고 적습니다(자료 1, Multiresolution).
- 결과물: 하이폴리 모델입니다. 보통 앱에는 들어가지 않고, 베이킹의 원본으로만 씁니다.
- 건너뛰는 경우: 아래 "순서를 바꾸거나 건너뛰는 흔한 경우"에 적었습니다.

### 4) 로우폴리(low poly) 모델링과 리토폴로지(retopology)

- 하는 일: 앱에서 쓸 가벼운 메시를 만듭니다. 하이폴리를 조각했다면 그 위에 새 메시를 겹쳐 덮는 방식으로 다시 짜는데, 이것을 리토폴로지라고 부릅니다. Blender 매뉴얼은 "if you have sculpted a character and want to simplify it for animation, you'll typically have to do this manually in a process known as retopologizing"이라고 적습니다(자료 1).
- 왜 손으로 하는가: 움직일 캐릭터의 면은 관절에서 잘 굽도록 몸의 흐름을 따라야 합니다. 같은 매뉴얼은 자동 리메시(remesh) 도구를 "Creating topology for a mesh that will be deformed (e.g. a character that will be animated)"에는 쓰지 말라고 하고, "no perfect automatic tools exist for this right now; it has to be done manually"라고 적습니다(자료 1).
- 자세: Unity 매뉴얼은 "Model in a T-pose if you can"이라고 권하고, 겨드랑이처럼 면을 다듬을 공간이 생기기 때문이라고 적습니다. 발은 원점에 두라고도 적습니다(자료 11).
- 결과물: 로우폴리 메시입니다. glTF로 내보내면 사각형과 다각형은 모두 삼각형으로 바뀝니다(자료 4).

### 5) UV 펼치기(UV unwrapping)

- 하는 일: 3D 표면을 2D 그림 위로 펼쳐서, 표면의 각 점이 텍스처 그림의 어느 자리를 쓰는지 정합니다. 귤껍질을 벗겨 펴듯이, 펼칠 때 자를 자리를 심(seam)이라고 부릅니다(자료 2).
- 왜 이 순서인가: Blender 매뉴얼은 "it is recommended to start unwrapping when only minor adjustments to the geometry of your model are required"라고 적습니다. 면을 더하면 UV를 다시 손봐야 하기 때문입니다(자료 2). 또 6단계 베이킹은 "Baking requires a mesh to have a UV map"이고(자료 2), 7단계에서 3D 화면에 칠하는 것도 UV를 거쳐 그림에 기록됩니다(자료 2).
- 결과물: UV 맵입니다.

### 6) 베이킹(baking)

- 하는 일: 모양이나 빛에서 나오는 정보를 텍스처 그림으로 구워 둡니다. Blender 매뉴얼이 적은 쓰임은 "Baking textures like base color or normal maps for export to game engines"와 "Baking ambient occlusion or procedural textures, as a base for texture painting or further edits"입니다(자료 2). 하이폴리에서 로우폴리로 구울 때는 "Selected to Active"를 씁니다(자료 2).
- 대표적인 결과물: 노멀 맵(normal map)은 하이폴리의 굴곡을 빛 계산에 흉내 내는 텍스처이고, AO(ambient occlusion) 맵은 틈과 구석에 드는 그늘을 기록한 텍스처입니다.
- Adobe Substance 3D Painter도 같은 일을 하며, 하이폴리가 없을 때는 "enable the Use Low Poly Mesh as High Poly Mesh checkbox instead"라고 안내합니다(자료 21). 하이폴리 없이도 굽기는 할 수 있습니다.

### 7) 텍스처링(texturing)

- 하는 일: 표면의 색과 재질을 정합니다. Blender는 3D 화면에서 모델 위에 바로 칠하고 UV를 거쳐 그림에 기록하는 Texture Paint를 제공하고, 외부 그림 프로그램을 써도 된다고 적습니다(자료 2). 정점마다 색을 칠하는 Vertex Paint도 있습니다(자료 2).
- glTF가 담는 재질: 기본 재질은 Base Color, Metallic, Roughness, 구운 AO, 노멀 맵, Emissive를 담는 metal/rough PBR 방식입니다(자료 4).
- 결과물: 색(base color) 텍스처와, 필요하면 다른 텍스처를 묶은 재질입니다.

### 8) 리깅(rigging)

- 하는 일: 캐릭터를 움직일 뼈대를 세웁니다. Blender에서 뼈대는 아마추어(armature)라는 오브젝트이고, 매뉴얼은 리그(rig)를 꼭두각시를 움직이는 "controls and strings"에 빗댑니다. 뼈대에는 편집 모드에서 정한 기본 자세인 "rest position"이 있습니다(자료 3). Unity 매뉴얼은 리깅을 "creating a skeleton of joints to control the movements of your model"이라고 적고, 엉덩이(hips)를 뼈 계층의 뿌리로 두라고 합니다(자료 11).
- 자동화: Blender의 Rigify는 팔, 다리, 척추 같은 부품을 조합해 컨트롤을 만들지만, 메시에 묶는 일은 하지 않습니다("It does not attach the rig to a mesh", 자료 3). Blender Studio는 "When a character model is fresh out of modeling/retopo, generating the control rig is the first step"이라고 적고, Rigify를 넓힌 CloudRig로 리그를 생성합니다(자료 9).
- 게임용 주의: 애니메이터가 잡는 컨트롤 뼈와 메시를 실제로 움직이는 변형 뼈(deform bone)를 나눌 수 있습니다. glTF 내보내기에는 "Export Deformation Bones only" 옵션이 있습니다(자료 4).
- 결과물: 아마추어입니다.

### 9) 스키닝(skinning)과 웨이트 페인팅(weight painting)

- 하는 일: 메시의 정점마다 어느 뼈를 얼마나 따라갈지(무게, weight)를 정해 뼈대에 묶습니다. Blender 매뉴얼은 아마추어를 메시에 잇는 일을 스키닝이라고 부르고, 메시를 실제로 휘게 하려면 Armature 모디파이어를 써야 한다고 적습니다(자료 3). 무게는 정점 그룹(vertex group)에 저장되고, 붓으로 무게를 칠하는 방식을 웨이트 페인팅이라고 부릅니다(자료 3).
- 자동 무게의 한계: "With Automatic Weights"는 뼈와의 거리로 무게를 계산하지만, 매뉴얼은 원하는 대로 휘지 않을 때가 많아 손으로 고쳐야 한다고 적습니다(자료 3).
- 시험: Unity 매뉴얼은 자동으로 먼저 묶은 뒤 간단한 애니메이션을 만들거나 가져와 스키닝을 시험하고("Creating a simple animation for your rig or importing some animation data to act as a test for the skinning"), 무게를 조금씩 다듬으라고 적습니다(자료 11).
- 정리 도구: 정점당 무게 수를 줄이는 "Limit Total"과, 무게의 합을 1로 맞추는 "Normalize All"이 있습니다(자료 3). 웹에서 이 두 가지가 왜 중요한지는 4번에 적었습니다.
- 결과물: 정점마다 뼈와 무게가 정해진 메시입니다. Blender Studio는 그다음에 관절이 굽을 때 모양을 바로잡는 코렉티브 셰이프 키(corrective shape key)를 만듭니다(자료 9).

### 10) 애니메이션(animation)

- 하는 일: 시간에 따라 뼈의 자세를 키프레임(keyframe)으로 기록해 서 있기, 걷기 같은 동작을 만듭니다. Blender에서는 동작 하나가 액션(action) 하나입니다.
- glTF에서: 애니메이션은 노드의 이동, 회전, 크기와 모프 타깃의 무게를 바꿉니다. 명세는 "`Walk`"와 "`Run`"처럼 동작마다 하나의 애니메이션으로 담기를 권합니다(자료 6).
- 제자리 동작과 루트 모션: Epic은 뿌리 뼈가 움직이지 않는 애니메이션은 "play in place with no actual movement"라고 적고, 애니메이션 데이터로 캐릭터를 옮기는 방식을 루트 모션(root motion)이라고 부릅니다(자료 17). 지금 앱의 걷기 클립은 제자리 동작이고, 위치는 코드가 옮깁니다(`docs/research/character-asset.md`).
- 결과물: 이름이 붙은 동작 클립입니다. 앱은 `Idle`과 `Walking_A`라는 이름으로 클립을 찾습니다(`packages/room-scene/src/character.tsx`).

### 11) 내보내기(export)와 엔진에서 확인하기

- 하는 일: 모델, 뼈대, 무게, 재질, 동작을 엔진이 읽는 파일로 내보내고, 실제 엔진(이 프로젝트에서는 three.js 앱)에서 움직여 봅니다. Blender의 glTF 내보내기는 메시, 재질, 텍스처, 애니메이션(키프레임, 셰이프 키, 스키닝)을 담습니다(자료 4).
- 액션을 내보내는 조건: 기본 모드에서는 오브젝트의 활성 액션이거나 NLA 트랙에 넣어 둔(stash) 액션만 내보내고, 그렇지 않은 액션은 내보내지 않습니다("not exported"). glTF 애니메이션의 이름은 기본으로 액션 이름입니다(자료 4).
- 왜 엔진에서 확인하는가: Blender Studio는 게임 DOGWALK를 만들며, 애니메이터가 동작을 확인하려면 게임을 직접 해 봐야 했다고("need to playtest the game to see the animations applied in action") 말했습니다. 또 "We were also not used to rigging for export and game engines in mind, so we made some mistakes"라고 말했습니다(자료 10).
- 결과물: `.glb` 파일과 앱에서 움직이는 모습입니다.

### 12) LOD(level of detail)

- 하는 일: 멀리 있을 때 쓸 가벼운 모델을 따로 둡니다. Epic은 LOD를 "optimize gameplay"를 위한 모델 변형으로 소개하고, LOD 0이 가장 정밀한 모델이며, LOD마다 뼈를 뺄 수도 있다고 적습니다(자료 16). Blender의 Decimate 모디파이어로 면을 줄일 수 있습니다(자료 1).
- three.js에서: `LOD` 오브젝트가 거리에 따라 미리 등록한 메시를 바꿔 그립니다(자료 8). `GLTFLoader`의 지원 확장 목록에는 LOD 확장이 없으므로, LOD마다 메시를 따로 불러와 코드로 묶어야 합니다(자료 8).
- 결과물: 단계별로 가벼워진 모델입니다.

### 순서를 바꾸거나 건너뛰는 흔한 경우

- 스컬프팅과 리토폴로지를 건너뜁니다: 블록아웃을 다듬어 바로 로우폴리를 만듭니다. Blender 매뉴얼이 적은 기본 모델링 순서(기본 도형으로 덩어리를 잡고 세부를 더함)가 이 길이고, Substance 3D Painter도 하이폴리 없이 굽는 방법을 안내합니다(자료 1, 21). 리토폴로지는 매뉴얼의 말대로 "if you have sculpted a character"일 때 필요한 단계입니다.
- 표면과 뼈대를 나란히 진행합니다: Blender Studio는 Settlers와 Sprite Fright에서 `char.modeling.blend`, `char.rigging.blend`, `char.shading.blend`를 따로 두고 합쳤으며, 모델러가 고치는 동안 리거와 셰이딩 담당이 각자의 파일에서 동시에 일할 수 있었다고 적습니다("can work in their respective files simultaneously"). 다만 이 방식은 오브젝트 이름과 정점 순서가 바뀌지 않는다는 데 기대므로("relies heavily on the fact that object names and vertex order don't change"), 정점을 더하거나 빼는 큰 변경이 끝난 뒤에 쓴다고 적습니다(자료 9).
- 최종 모델보다 임시 캐릭터를 먼저 만듭니다: 3번에 따로 적었습니다.
- 애니메이션을 새로 만들지 않고 가져다 씁니다: Epic은 리타기팅(retargeting)을 "repurposing existing animations for use between multiple characters"라고 설명합니다(자료 14). three.js에도 `SkeletonUtils.retargetClip`이 있습니다(자료 8).
- 리그를 손으로 짓지 않고 생성합니다: Rigify와 CloudRig가 그 예입니다(자료 3, 9).
- LOD를 만들지 않습니다: Epic은 LOD를 최적화 수단으로 설명하므로, 성능 문제가 없으면 만들 이유가 적다고 판단합니다.

## 2. 스타일라이즈드 핸드페인티드에서 달라지는 점

사실적인(photoreal) 캐릭터의 흔한 길은 "하이폴리를 조각하고, 로우폴리로 다시 짜고, 노멀 맵과 AO를 굽고, PBR 텍스처를 만드는" 순서입니다(자료 1, 2, 21). 핸드페인티드(ADR 0009의 용어)가 어디를 다르게 하는지 찾은 근거는 다음과 같습니다. 근거가 약한 항목은 그렇다고 적었습니다.

| 단계                        | 핸드페인티드에서 찾은 것                                                                                                                                                                                                                                                                  | 근거의 세기                                                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 스컬프팅과 노멀 맵          | 하이폴리 없이도 굽기를 할 수 있고(자료 21), Blender 매뉴얼은 AO를 칠하기의 밑바탕으로 굽는 쓰임을 적습니다("as a base for texture painting", 자료 2). 즉 로우폴리에서 AO만 구워 칠하기의 밑바탕으로 쓰는 길이 도구 문서에 있습니다.                                                       | 도구가 그렇게 할 수 있다는 근거입니다. "핸드페인티드 게임은 하이폴리와 노멀 맵을 생략한다"는 관행을 스튜디오가 직접 밝힌 1차 자료는 찾지 못했습니다.    |
| 색과 그늘                   | 색을 모델 위에 직접 칠합니다(자료 2). glTF의 `KHR_materials_unlit` 확장은 쓰임새의 하나로 "Stylized materials (such as "anime" or "hand-drawn" looks) in which lighting is undesirable for aesthetic reasons"를 듭니다(자료 7). 빛과 그늘을 모두 그림에 칠하고 장면의 빛을 끄는 길입니다. | 확장 명세의 근거입니다. ADR 0009의 화풍은 그림자가 부드럽게 이어지고 three.js의 빛이 화면의 절반을 정한다고 적으므로, 이 길은 맞지 않는다고 판단합니다. |
| 버텍스 컬러                 | glTF의 `COLOR_0`은 "used as an extra multiplier for the base color value"이고(자료 6), three.js의 `GLTFLoader`는 이 속성이 있으면 재질의 `vertexColors`를 켭니다(자료 8). Blender의 Vertex Paint는 "a simple way of painting color onto an object"입니다(자료 2).                         | 기술로 되는지에 대한 근거입니다. 핸드페인티드 게임이 버텍스 컬러를 쓰는지에 대한 1차 자료는 찾지 못했습니다.                                            |
| 색 팔레트 그림              | KayKit Adventurers는 캐릭터 전체에 "1024×1024 그라데이션 아틀라스 한 장"을 씁니다(`docs/research/character-asset.md`가 인용한 KayKit README). 칠하는 대신 UV를 색 띠 위에 놓아 색을 고르는 방식입니다.                                                                                    | 제작자의 1차 자료이지만, 핸드페인티드가 아니라 색 띠 그림을 입힌 로우폴리 화풍의 예입니다.                                                              |
| 리깅과 스키닝               | Blender Studio는 근육이나 물리 시뮬레이션 없이 "Just good old bones and shape key correctives"를 쓰고, 그 이유의 하나로 "the art styles we've aimed for didn't rely on anything more complex"를 듭니다(자료 9).                                                                           | 스튜디오가 직접 쓴 근거입니다. 다만 그 스튜디오의 화풍(영화)에 대한 말입니다.                                                                           |
| 붓 터치 결(ADR 0009의 질감) | 찾지 못했습니다. Valve의 Dota 2 텍스처 안내("Color Texture Light Baking")가 관련 있어 보였으나 본문을 읽지 못했습니다(아래 "확인하지 못해 근거로 쓰지 않은 자료").                                                                                                                        | 근거가 없습니다.                                                                                                                                        |

정리하면, 1차 자료로 확인한 것은 "하이폴리 없이 로우폴리에서 굽고 칠할 수 있다", "색을 텍스처나 정점에 직접 칠할 수 있다", "스타일라이즈드면 뼈대의 변형이 단순해도 된다"까지입니다. "핸드페인티드는 스컬프팅과 노멀 맵을 생략하는 것이 업계 관행이다"라는 말은 커뮤니티 글에만 있었고, 1차 자료로는 확인하지 못했습니다.

## 3. 임시 모델로 먼저 이어 보기

### 찾은 관행

최종 모델이 나오기 전에 단순한 임시 캐릭터로 애니메이션과 게임 연결을 먼저 시험하는 관행은, 만든 사람들이 직접 쓴 자료에 여러 번 나옵니다.

| 자료                                       | 부른 이름                                 | 한 일과 얻은 것                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Insomniac Games, Ratchet & Clank(자료 19)  | proto-model, proto-character, prototyping | 캐릭터와 동작의 저해상도 판을 먼저 만들었습니다("prototyping low-resolution versions of our characters and their respective animations"). 이 캐릭터는 기본 도형으로 만들었고 최종 모습과 대략만 닮았습니다("constructed with primitive objects and only roughly resembled their future incarnations"). 이것을 새 레벨에 넣어 애니메이션, 프로그래밍, 기획의 문제를 찾았고("nose out potential animation, programming, and design problems"), 프로토타입 단계에서 타이밍을 다듬어 완성된 애니메이션을 다시 만드는 일을 자주 피했다고 적습니다("we could often avoid reworking polished animations"). 프로그래머는 게임플레이 코드를 먼저 시작할 수 있었습니다. |
| Epic Games, Jay Hosfelt, GDC 2014(자료 18) | "gray box" animation assets               | 소개문은 "the game designers can't wait for final art before finding the fun in the gameplay"라고 적고, 발표는 "creating quick "gray box" animation assets for the designers that allow for quick iteration cycles"를 다룹니다.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Unity, Starter Assets(자료 13)             | prototyping용 캐릭터                      | Unity가 직접 만든 3인칭 패키지에 "an original armature, fully rigged with custom animations"를 넣고, 이것이 "simplifies replacing the armature with another character that uses a humanoid avatar"라고 적습니다. 나중에 바꿔 끼울 것을 전제로 한 임시 캐릭터입니다.                                                                                                                                                                                                                                                                                                                                                                                           |
| Unity 매뉴얼(자료 11)                      | 시험 애니메이션                           | 스키닝을 확인하려고 간단한 애니메이션을 만들거나 가져와 시험하라고 적습니다("Creating a simple animation for your rig or importing some animation data to act as a test for the skinning").                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Blender Studio, DOGWALK(자료 10)           | 이름 없음                                 | 처음에 데모 환경을 Blender에서 만들어 큰 glTF 하나로 Godot에 넣어 보며("exported it as one big glTF to throw it in Godot") Blender에서 엔진까지의 길을 먼저 시험했습니다. 애니메이터는 게임을 직접 해 봐야 동작을 확인할 수 있었고, 게임 엔진으로 내보낼 리그에서 실수를 했다고 말합니다.                                                                                                                                                                                                                                                                                                                                                                     |
| Epic, IK Rig 리타기팅(자료 15)             | 예제 캐릭터(Mannequin)                    | 리타기팅 예제의 원본으로 "the Unreal Engine Mannequin available from the Third Person Template"을 씁니다. 엔진이 기본으로 주는 캐릭터의 동작을 다른 캐릭터로 옮기는 예입니다.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

이름에 대해: 이 단계를 "proxy"라는 이름으로 정의한 도구 회사나 스튜디오의 1차 자료는 찾지 못했습니다. 1차 자료에 나온 이름은 proto-model과 proto-character(Insomniac), "gray box"(Epic), prototype(Unity, Insomniac)입니다. 지금 `blender/character.py`는 이것을 "더미"라고 부릅니다.

Insomniac의 proto-character는 "기본 도형으로 만들고 최종 모습과 대략만 닮은" 캐릭터였으므로, 공과 기둥을 이은 지금의 더미와 같은 종류입니다.

### 나중에 최종 모델로 바꿔 끼우려면 맞춰 둘 것

- 뼈 이름과 계층: three.js의 `AnimationMixer`는 클립의 트랙을 이름으로 뼈에 연결합니다(`PropertyBinding.findNode`가 `skeleton.getBoneByName`과 자식 노드의 `name`으로 찾습니다, 자료 8). 뼈 이름이 바뀌면 같은 클립이 움직이지 않습니다.
- 기본 자세: Epic은 리타기팅할 두 캐릭터가 "matching reference poses"를 가져야 하고, 하나가 T 자세이고 하나가 A 자세이면 맞춰야 한다고 적습니다(자료 15).
- 비율: Blender가 내보낸 지금의 `rogue.glb`는 `Idle`과 `Walking_A` 모두 뼈 41개 전부에 이동(translation), 회전, 크기 트랙이 있습니다(자료 22). 이동 트랙은 클립을 만든 모델의 뼈 길이를 담고 있으므로, 비율이 다른 모델에 그대로 틀면 믹서가 그 값을 뼈에 써서 뼈 길이가 원래 모델대로 돌아갑니다(자료 8, 5번 참고). 최종 모델의 비율이 더미와 다르면 클립을 다시 만들거나 리타기팅해야 합니다.
- 메시의 정점 순서: Blender Studio의 합치기 방식은 오브젝트 이름과 정점 순서가 바뀌지 않아야 무게와 셰이프 키를 옮길 수 있다고 적습니다(자료 9). 지금은 무게를 스크립트가 계산하므로, 모양이 바뀌어도 다시 실행하면 된다고 판단합니다.
- 파일의 약속: 앱이 기대하는 것은 아래 목록과 같습니다.

### 이 저장소에서 더미를 앱에 이으려면 알아 둘 것

`packages/room-scene/src/character.tsx`와 열린 Blender의 `Dummy_1.6m`을 견주어 확인한 내용입니다.

- 파일과 클립: 앱은 `models/rogue.glb` 한 파일을 불러오고, `Idle`과 `Walking_A`라는 이름의 클립이 없으면 오류를 냅니다. 더미에는 아직 액션이 없습니다. 장면에 있는 `Idle`, `Walking_A` 액션은 비교용으로 불러온 Rogue의 것입니다.
- 크기: 앱은 서 있는 자세의 경계 상자로 키를 재서 `CHARACTER_HEIGHT`(0.8m)에 맞춥니다. 그래서 더미의 키가 1.6m여도 0.8m로 줄어 보입니다. ADR 0010이 적은 대로 키를 바꾸려면 앱 코드를 고쳐야 합니다.
- 방향: 모델은 +Z를 봐야 하고, 이것은 Blender의 -Y입니다(`blender/character.py`의 머리말).
- 재질: 더미의 재질 `Dummy_Body`와 `Dummy_Eye`는 뷰포트 색(`diffuse_color`)만 정했고, Principled BSDF의 Base Color는 기본값(0.8 회색) 그대로입니다. glTF 내보내기는 기본으로 Principled BSDF의 Base Color를 읽으므로(자료 4), 기본 설정으로 내보내면 몸과 눈이 모두 회색이 됩니다. 내보내기의 Materials를 "Viewport"로 두면 뷰포트 재질(Base Color, Roughness, Metalness)만 내보냅니다(자료 4).
- 모디파이어: 몸통(`Body`)에만 Subdivision 모디파이어가 있습니다. 내보내기의 "Apply Modifiers"는 기본이 꺼져 있으므로, 켜지 않으면 나누기 전의 몸통이 나갑니다(자료 5). 켜면 내보내기가 Armature 모디파이어만 잠시 끄고 나머지를 적용합니다(자료 5).
- 메시 수: 더미는 따로 떨어진 메시 13개입니다. Unity는 캐릭터마다 스킨 메시를 하나만 쓰라고 권하며 "Using two skinned meshes in place of a single one could roughly double the rendering time"이라고 적습니다(자료 12). three.js에서도 같은지는 1차 자료로 확인하지 못했습니다.

## 4. 웹(three.js, glTF)에서 신경 쓸 것

명세와 공식 문서, 이 프로젝트가 쓰는 three r187의 소스에 있는 것만 적었습니다.

| 항목                 | glTF 2.0 명세와 Blender 내보내기                                                                                                                                                                                                                                                                        | three.js r187                                                                                                                                                                                                                    | 지금의 더미와 Rogue                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 정점당 뼈 수         | `JOINTS_n`과 `WEIGHTS_n` 한 쌍이 "up to four joint indices and their weights per vertex"를 담고, 더 많으면 `_1` 쌍을 더합니다. 다만 클라이언트는 "only a single set of up to four weights and joints"만 지원해도 됩니다(자료 6). Blender 내보내기의 "Bone Influences" 기본값은 4입니다(자료 5).         | `GLTFLoader`는 `JOINTS_0`과 `WEIGHTS_0`만 `skinIndex`와 `skinWeight`로 읽고, 셰이더는 정점마다 뼈 4개를 섞습니다(자료 8). 5번째부터는 쓰이지 않습니다.                                                                           | 더미는 정점 10,074개 모두 무게가 있고, 정점당 뼈는 최대 2개이며, 무게의 합은 모두 1입니다.                |
| 무게의 합            | 정수형으로 저장한 무게는 합이 "exactly 1.0"이어야 하고, 실수형은 1에 "as close as reasonably possible"이어야 합니다(자료 6). Blender에는 이를 맞추는 "Normalize All"과 정점당 수를 줄이는 "Limit Total"이 있습니다(자료 3).                                                                             | 같은 명세를 따릅니다.                                                                                                                                                                                                            | 위와 같습니다.                                                                                            |
| 뼈 개수              | 명세에서 뼈 개수의 상한은 찾지 못했습니다. 게임용 리그는 "Export Deformation Bones only"로 컨트롤 뼈를 뺄 수 있습니다(자료 4).                                                                                                                                                                          | 뼈 행렬을 텍스처에 담고, 뼈 수에 맞춰 텍스처 크기를 키웁니다(`Skeleton.computeBoneTexture`, 자료 8). 소스에 고정된 상한은 없습니다. Unity는 "the fewer bones you use, the better the performance is"라고 적습니다(자료 12).      | 더미 17개, Rogue 41개입니다.                                                                              |
| 모프 타깃(셰이프 키) | 개수에 상한은 없고, 클라이언트는 "at least eight morphed attributes"를 지원해야 합니다(SHOULD). 이름은 명세가 정하지 않아 많은 도구가 `extras.targetNames`에 적습니다(자료 6). Blender는 셰이프 키를 모프 타깃으로 내보내지만, 모디파이어를 적용하면 일반 오브젝트의 셰이프 키는 남지 않습니다(자료 5). | 모프 데이터를 텍스처(`DataArrayTexture`)에 담고(자료 8), `GLTFLoader`는 `extras.targetNames`로 `morphTargetDictionary`를 만듭니다(자료 8).                                                                                       | 둘 다 없습니다.                                                                                           |
| 메시와 재질 수       | 명세의 상한은 없습니다. Unity는 캐릭터마다 스킨 메시 하나, 재질은 되도록 적게 쓰라고 권합니다(자료 12).                                                                                                                                                                                                 | 1차 자료로 따로 확인하지 못했습니다.                                                                                                                                                                                             | 더미는 메시 13개, 재질 2개입니다. Rogue는 메시 6개, 재질 1개입니다.                                       |
| 삼각형 수            | 사각형과 다각형은 삼각형으로 바뀌고, UV가 끊긴 곳과 각진 모서리에서는 정점이 나뉘어 Blender보다 정점이 늘 수 있습니다(자료 4). 명세와 문서에 권장 예산은 없습니다.                                                                                                                                      | 권장 예산은 찾지 못했습니다.                                                                                                                                                                                                     | 더미 1.6m는 20,096개이고 몸통의 Subdivision까지 적용하면 44,608개입니다. Rogue는 4,263개입니다.           |
| 텍스처               | 기본 명세는 PNG와 JPEG만 지원하고(자료 6), 기본 색 텍스처는 sRGB로 저장합니다(자료 6). Blender 내보내기는 웹에서 파일이 작은 JPEG와 WebP를 고를 수 있습니다(자료 4). 크기가 2의 거듭제곱이 아닌 텍스처는, 그런 텍스처를 잘 지원하지 않는 플랫폼에서 클라이언트가 늘려야 합니다(자료 6).                 | WebGL 2만 쓰고(자료 8), 최대 텍스처 크기는 기기에서 읽은 `MAX_TEXTURE_SIZE`입니다(`capabilities.maxTextureSize`, 자료 8). `EXT_texture_webp`, `EXT_texture_avif`, `KHR_texture_basisu`(KTX2, `setKTX2Loader` 필요)를 지원합니다. | Rogue는 PNG 한 장입니다. 더미는 텍스처가 없습니다.                                                        |
| 파일 크기            | 명세에 상한은 없습니다. Blender 내보내기는 Draco 압축을 켤 수 있습니다(기본 꺼짐, 자료 5).                                                                                                                                                                                                              | Draco는 `DRACOLoader`, meshopt는 `setMeshoptDecoder`를 따로 붙여야 풀 수 있습니다. `KHR_mesh_quantization`도 지원합니다(자료 8).                                                                                                 | Rogue는 다듬은 뒤 345,128바이트입니다. 다듬기 전 3.6 MB의 대부분은 클립 76개였습니다(character-asset.md). |
| 애니메이션 클립      | 애니메이션은 노드의 `translation`, `rotation`, `scale`과 모프의 `weights`를 바꾸고, 보간은 `STEP`, `LINEAR`, `CUBICSPLINE`입니다. 명세는 재생 순서나 반복 같은 실행 방식을 정하지 않습니다(자료 6). Blender 내보내기는 기본으로 모든 뼈의 이동, 회전, 크기를 표본으로 구워 내보냅니다(자료 5).          | `gltf.animations`가 `AnimationClip` 배열이고, 움직이는 오브젝트마다 `AnimationMixer`를 하나씩 둡니다(자료 8). 트랙은 이름으로 뼈를 찾습니다.                                                                                     | Rogue의 두 클립 모두 41개 뼈에 이동, 회전, 크기 트랙이 있습니다. 더미는 클립이 없습니다.                  |
| LOD                  | 기본 명세에는 LOD가 없습니다.                                                                                                                                                                                                                                                                           | `GLTFLoader`의 지원 확장 목록에 LOD 확장이 없고, `LOD` 오브젝트로 코드에서 묶습니다(자료 8).                                                                                                                                     | 없습니다.                                                                                                 |
| 좌표와 단위          | +Y가 위, 에셋의 앞은 +Z, 길이는 미터입니다(character-asset.md가 인용한 명세).                                                                                                                                                                                                                           | 같은 좌표를 씁니다.                                                                                                                                                                                                              | 더미는 Blender의 -Y를 보도록 만들어, 내보내면 +Z를 봅니다.                                                |

## 5. 한 모델로 여러 키 나타내기

ADR 0010은 키를 1.0~1.9m에서 고르고, 키가 클수록 머리가 조금 커지는(약 4.5등신에서 6.8등신) 규칙을 정했습니다. 그래서 모델 전체를 같은 비율로 늘이고 줄이는 것만으로는 이 규칙을 지킬 수 없습니다. 흔한 방법과, glTF와 three.js에서 되는지를 정리했습니다.

| 방법                      | 어떻게 하는가                                                                    | glTF에서                                                                                                                                                                                        | three.js r187에서                                                                                                                                                                                                                                                 | ADR 0010과 맞는지와 주의할 점                                                                                                                                                                                                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 모델 전체를 늘이고 줄이기 | 뿌리 노드의 크기 하나를 바꿉니다.                                                | 됩니다.                                                                                                                                                                                         | 됩니다. 지금 앱이 이 방식으로 키를 0.8m에 맞춥니다.                                                                                                                                                                                                               | 등신이 그대로라 맞지 않습니다. ADR 0010의 Considered Options는 이 방식을 "1.0m 캐릭터는 아이가 아니라 작은 어른처럼 보이고"라는 이유로 뺐습니다.                                                                                                                                                      |
| 뼈 길이 바꾸기            | 키에 따라 다리, 몸통, 목 뼈의 위치나 크기를, 머리 뼈의 크기를 코드에서 바꿉니다. | 뼈는 노드이고, 뼈 노드의 이동과 크기는 스키닝으로 메시에 적용됩니다(명세의 예제가 "the translation and scale parameters of nodes 3 and 4 are applied through skinning"이라고 적습니다, 자료 6). | 뼈는 `Object3D`이므로 `position`과 `scale`을 바꿀 수 있습니다. 다만 클립에 그 뼈의 이동이나 크기 트랙이 있으면 `mixer.update`가 매 프레임 덮어씁니다(자료 8). Blender 내보내기의 기본 설정은 모든 뼈의 트랙을 남기고, 지금의 Rogue 클립도 그렇습니다(자료 5, 22). | 머리 비율까지 맞출 수 있습니다. 클립에서 그 트랙을 빼거나, 바꾼 값을 `mixer.update` 뒤에 다시 넣어야 합니다. 부모 뼈의 크기는 자식 뼈에 이어지므로, 한 축으로만 늘인 뼈의 자식이 돌면 모양이 비스듬히 찌그러질 수 있다고 판단합니다(직접 시험하지 않았습니다).                                        |
| 모프 타깃(셰이프 키)      | 가장 작은 키와 가장 큰 키의 모양을 셰이프 키로 두고, 키에 따라 무게를 섞습니다.  | 됩니다. 모프의 변위는 "applied before any transformation matrices affecting the mesh vertices, such as skinning"입니다(자료 6).                                                                 | 됩니다. `morphTargetInfluences`로 섞고, 이름은 `morphTargetDictionary`로 찾습니다(자료 8).                                                                                                                                                                        | 메시만 바뀌고 뼈의 자리는 그대로이므로, 키를 바꾸면 무릎과 팔꿈치가 굽는 자리가 메시와 어긋난다고 판단합니다. 그래서 뼈 길이 바꾸기와 함께 써야 한다고 판단합니다. 셰이프 키끼리는 정점 수와 순서가 같아야 합니다.                                                                                    |
| 키마다 따로 만든 모델     | 키 몇 가지의 모델을 따로 만들고, 같은 뼈 이름과 계층을 씁니다.                   | 됩니다. 파일이나 메시가 늘어납니다.                                                                                                                                                             | 클립은 뼈 이름으로 연결되므로 여러 모델이 나눠 쓸 수 있습니다. 다만 이동 트랙이 원래 모델의 뼈 길이를 담으므로 `SkeletonUtils.retargetClip`(기본 `preserveBonePositions: true`)으로 옮기거나 이동 트랙을 빼야 합니다(자료 8).                                     | 키를 몇 가지로만 고를 수 있습니다. Unreal은 비율이 다른 캐릭터가 같은 뼈대를 쓰면 리타기팅으로 "the differences in their proportions are taken out of the equation"이라고 설명하고, 뼈의 이동을 애니메이션이 아니라 뼈대에서 가져오는 설정을 둡니다(자료 14). three.js에는 그런 설정이 따로 없습니다. |

알아 둘 점:

- 지금의 스크립트로 셰이프 키를 만들 때: `taper_mesh`는 팔, 다리, 목의 곧은 부분에 `ring_spacing`(0.02m)마다 마디선을 두므로, 키가 달라지면 마디선 수도 달라집니다. 몸통은 단면 사이에 고정된 수(`torso_rings_between`)를 넣으므로 키와 상관없이 같습니다. 셰이프 키로 쓰려면 모든 키에서 마디선 수가 같아야 합니다.
- 셰이프 키와 모디파이어: 내보낼 때 모디파이어를 적용하면 일반 오브젝트의 셰이프 키는 남지 않습니다(자료 5). 몸통의 Subdivision처럼 모양을 바꾸는 모디파이어는 셰이프 키를 만들기 전에 메시에 적용해 두어야 합니다.
- 실제 게임의 캐릭터 꾸미기가 키를 어떤 방식으로 바꾸는지 스튜디오가 직접 밝힌 1차 자료는 찾지 못했습니다. 위 표의 "판단"은 명세와 소스의 동작에서 끌어낸 것입니다.
- 키를 바꾸는 방식은 뼈 이름과 클립의 트랙 구성에 영향을 주므로, 최종 뼈대를 정하기 전에 더미로 three.js에서 먼저 시험해 볼 만하다고 판단합니다.

## 6. 우리 프로젝트에 대입

`blender/character.py`와 열린 Blender의 `Dummy_1.6m` 기준입니다. "bpy로 만들기"는 열린 Blender에 MCP로 코드를 실행해 만드는 이 프로젝트의 방식으로 보았을 때의 판단입니다.

| 단계                   | 지금 상태                                                                                                                                                                                                                      | bpy로 만들기                                                                                                                                                              | 판단의 근거와 세기                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1 콘셉트 아트, 3면도   | 그림은 없습니다. 레퍼런스 게임(ADR 0009)과 등신 규칙(ADR 0010)이 일부를 대신합니다.                                                                                                                                            | 그림을 그리는 일은 bpy의 범위 밖입니다. 그림이 생기면 이미지 엠프티로 세우는 일은 쉽습니다.                                                                               | Blender 매뉴얼의 Empties(자료 1)입니다.                                                                |
| 2 블록아웃             | 됐습니다. 공, 둥근 기둥, 단면을 이은 몸통으로 1.0·1.3·1.6·1.9m 더미를 세워 비율을 골랐습니다.                                                                                                                                  | 쉽습니다. 이미 했습니다.                                                                                                                                                  | 이 저장소의 결과입니다.                                                                                |
| 3 스컬프팅             | 하지 않았습니다.                                                                                                                                                                                                               | 어렵습니다. `bpy.ops.sculpt.brush_stroke`는 붓질의 좌표를 받지만, 원하는 굴곡을 좌표로 적어 내는 일은 붓으로 하는 것보다 훨씬 어렵다고 판단합니다.                        | 매뉴얼은 조각 모드가 붓 방식이라고 적습니다(자료 1). 직접 시험하지 않아 근거가 약합니다.               |
| 4 로우폴리, 리토폴로지 | 사실상 됐습니다. 더미는 처음부터 마디선이 있는 로우폴리로 코드가 만듭니다. 다만 몸이 따로 떨어진 메시 13개가 겹친 모양이고, 삼각형이 20,096개(몸통의 Subdivision까지 적용하면 44,608개)로 Rogue(4,263개)의 약 5배(10배)입니다. | 수치로 적을 수 있는 모양이면 쉽습니다. 조각한 모양을 덮어 다시 짜는 일은 어렵습니다.                                                                                      | 매뉴얼은 움직일 캐릭터의 면을 자동으로 짜는 완전한 도구가 없다고 적습니다(자료 1).                     |
| 5 UV 펼치기            | 없습니다. UV 레이어가 0개입니다.                                                                                                                                                                                               | 부르기는 쉽습니다(`bpy.ops.uv.smart_project`, 심을 표시한 뒤 `bpy.ops.uv.unwrap`). 칠하기 좋은 배치는 화면으로 보며 고쳐야 하므로 중간이라고 판단합니다.                  | 연산자는 API 문서에서 확인했습니다. 배치의 품질은 판단입니다.                                          |
| 6 베이킹               | 없습니다.                                                                                                                                                                                                                      | 쉽습니다(`bpy.ops.object.bake`). 하이폴리가 없으므로 AO를 칠하기 바탕으로 굽는 정도가 됩니다.                                                                             | 자료 2입니다.                                                                                          |
| 7 텍스처링             | 없습니다. 재질 두 개에 뷰포트 색만 있고, 내보낼 Base Color는 회색입니다.                                                                                                                                                       | 단색, 버텍스 컬러, 절차적 무늬를 텍스처로 굽는 일은 쉽습니다. 붓 터치 결을 코드로 칠하는 일은 가장 어렵습니다. `bpy.ops.paint.image_paint`도 붓질 좌표를 받는 방식입니다. | ADR 0009의 Consequences와 같은 판단입니다. 핸드페인티드 질감을 코드로 만든 1차 자료는 찾지 못했습니다. |
| 8 리깅                 | 됐습니다. 뼈 17개, `Hips`가 뿌리이고, 관절 자리를 키에서 계산합니다. 뼈대는 1.6m 더미에만 있습니다.                                                                                                                            | 쉽습니다. 이미 했습니다.                                                                                                                                                  | 엉덩이를 뿌리로 두는 것은 Unity의 권장과 같습니다(자료 11).                                            |
| 9 스키닝               | 됐습니다. 조각마다 규칙으로 무게를 계산하고 관절 앞뒤에서 두 뼈를 섞습니다. 정점당 뼈 최대 2개, 무게 합 1입니다. 시험 자세(`rig_test_pose`)로 굽혀 보았습니다.                                                                 | 조각이 나뉜 지금의 몸에서는 쉽습니다. 하나로 이은 메시에서 겨드랑이처럼 여러 뼈가 만나는 곳은 어려워집니다.                                                               | 매뉴얼은 자동 무게도 손으로 고쳐야 할 때가 많다고 적습니다(자료 3).                                    |
| 10 애니메이션          | 없습니다.                                                                                                                                                                                                                      | 키프레임 넣기는 쉽습니다(`keyframe_insert`, NLA에 넣기). 자연스러운 걷기를 수치로 다듬는 일은 어렵다고 판단합니다.                                                        | 동작의 품질은 판단이며 근거가 약합니다. 대안은 리타기팅입니다(자료 14).                                |
| 11 내보내기, 엔진 확인 | 없습니다.                                                                                                                                                                                                                      | 쉽습니다(`bpy.ops.export_scene.gltf`). 3번의 "알아 둘 것"(재질, 모디파이어, 클립 이름, 크기)을 맞춰야 합니다.                                                             | 자료 4, 5입니다.                                                                                       |
| 12 LOD                 | 없습니다.                                                                                                                                                                                                                      | Decimate 모디파이어로 쉽습니다. 다만 캐릭터가 다섯 명까지이고 디오라마 시점에서 멀리 보이므로 필요성은 낮다고 판단합니다.                                                 | 성능을 재 보지 않은 판단입니다.                                                                        |

다음 단계에 대해:

- 흐름의 순서로 보면 다음은 10 애니메이션이고, 그 뒤가 11 내보내기와 엔진 확인입니다. Unity 매뉴얼은 스키닝 직후에 간단한 시험 애니메이션으로 무게를 확인하라고 적습니다(자료 11).
- 3번의 자료대로라면, 표면(5~7)을 만들기 전에 더미에 짧은 서 있기와 걷기를 붙여 앱까지 이어 보는 것은 Insomniac, Epic, Unity가 기록한 관행과 같은 방향입니다. 이렇게 하면 내보내기 설정, 축과 크기, 클립 이름, 서 있기와 걷기 사이의 섞기, 키를 바꾸는 방식(5번)을 최종 모델 전에 확인할 수 있습니다. 반대로 최종 모습, 핸드페인티드 질감, 최종 모델의 성능은 확인할 수 없습니다. 이어 볼지는 사용자가 정할 일입니다.

## 7. 용어 표

| 용어                                                  | 풀이                                                                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 파이프라인(pipeline)                                  | 에셋을 만드는 단계들의 순서와, 단계 사이에 넘기는 결과물의 약속입니다.                                                    |
| 콘셉트 아트(concept art)                              | 3D로 만들기 전에 캐릭터의 모습과 색을 정하는 그림입니다.                                                                  |
| 3면도, 턴어라운드(turnaround), 모델 시트(model sheet) | 같은 캐릭터를 정면, 옆면, 뒷면처럼 여러 방향에서 같은 크기로 그린 그림입니다. 모델링할 때 바탕에 깝니다.                  |
| 레퍼런스 이미지(reference image)                      | 모델링할 때 3D 화면 뒤에 띄워 두고 따라 만드는 그림입니다. Blender에서는 이미지 엠프티로 띄웁니다.                        |
| 블록아웃(blockout)                                    | 기본 도형으로 대략의 덩어리와 비율을 잡는 단계나 그 모델입니다.                                                           |
| 프리미티브(primitive)                                 | 공, 상자, 원기둥처럼 프로그램이 바로 만들어 주는 기본 도형입니다.                                                         |
| 스컬프팅(sculpting)                                   | 붓으로 표면을 밀고 당겨 점토처럼 빚는 모델링 방식입니다.                                                                  |
| 하이폴리(high poly)                                   | 면이 아주 많아 세부가 살아 있는 모델입니다. 앱에 직접 넣지 않고 베이킹의 원본으로 씁니다.                                 |
| 로우폴리(low poly)                                    | 앱에서 실제로 쓰는, 면이 적은 모델입니다.                                                                                 |
| 토폴로지(topology)                                    | 메시의 점, 선, 면이 이어진 구조와 흐름입니다. 관절이 잘 굽는지가 여기에 달립니다.                                         |
| 리토폴로지(retopology)                                | 조각한 모델 위에 움직이기 좋은 흐름의 새 메시를 덮어 다시 짜는 일입니다.                                                  |
| 리메시(remesh)                                        | 메시를 자동으로 고른 면으로 다시 만드는 기능입니다. 움직일 캐릭터의 최종 면에는 맞지 않습니다.                            |
| 데시메이트(decimate)                                  | 모양을 크게 바꾸지 않고 면 수를 줄이는 기능입니다.                                                                        |
| 서브디비전 서피스(subdivision surface)                | 면을 잘게 나눠 표면을 부드럽게 만드는 모디파이어입니다. 더미의 몸통에 있습니다.                                           |
| 마디선, 에지 루프(edge loop)                          | 팔다리를 빙 두르는 고리 모양의 선입니다. 관절에서 메시가 굽으려면 이 고리가 있어야 합니다.                                |
| T 자세(T-pose), A 자세(A-pose)                        | 팔을 옆으로 수평으로 벌린 기본 자세와, 비스듬히 내린 기본 자세입니다.                                                     |
| UV, UV 맵                                             | 3D 표면의 각 점이 2D 텍스처의 어느 자리를 쓰는지 적은 좌표입니다.                                                         |
| UV 펼치기(UV unwrapping)                              | 3D 표면을 2D로 펼쳐 UV 맵을 만드는 일입니다.                                                                              |
| 심(seam)                                              | UV를 펼칠 때 자르는 선입니다.                                                                                             |
| UV 아일랜드(UV island)                                | 펼친 UV에서 서로 이어진 한 조각입니다.                                                                                    |
| 텍스처(texture)                                       | 3D 모델의 표면에 입히는 그림입니다.                                                                                       |
| 텍스처 아틀라스(texture atlas)                        | 여러 부분의 그림이나 색을 한 장에 모아 둔 텍스처입니다.                                                                   |
| 베이킹(baking)                                        | 모양이나 빛에서 나오는 정보를 텍스처 그림으로 구워 저장하는 일입니다.                                                     |
| 노멀 맵(normal map)                                   | 표면의 굴곡을 빛 계산에 흉내 내도록 방향을 색으로 기록한 텍스처입니다.                                                    |
| AO, 앰비언트 오클루전(ambient occlusion)              | 틈과 구석에 드는 그늘입니다. 구워 두면 칠하기의 밑바탕이나 재질의 그늘로 씁니다.                                          |
| 메시 맵(mesh map)                                     | Substance 3D Painter가 메시에서 구워 내는 노멀, AO 같은 텍스처를 묶어 부르는 말입니다.                                    |
| 텍스처 페인팅(texture painting)                       | 3D 화면에서 모델 위에 직접 칠해 텍스처에 기록하는 일입니다.                                                               |
| 버텍스 컬러(vertex color), 컬러 어트리뷰트            | 텍스처 대신 정점마다 저장한 색입니다. glTF에서는 `COLOR_0`이고 기본 색에 곱해집니다.                                      |
| PBR(physically based rendering)                       | 금속성, 거칠기 같은 물리 값으로 빛 반응을 계산하는 재질 방식입니다. glTF의 기본 재질이 이 방식입니다.                     |
| 언릿(unlit)                                           | 장면의 빛을 받지 않고 칠한 색 그대로 보이는 재질입니다. glTF에서는 `KHR_materials_unlit` 확장입니다.                      |
| 리깅(rigging), 리그(rig)                              | 캐릭터를 움직일 뼈대와 조종 장치를 만드는 일과 그 결과입니다.                                                             |
| 아마추어(armature)                                    | Blender에서 뼈들을 담는 오브젝트입니다.                                                                                   |
| 본(bone), 조인트(joint)                               | 뼈대의 뼈 하나입니다. glTF는 뼈를 노드로 두고 조인트라고 부릅니다.                                                        |
| 레스트 포즈(rest pose)                                | 뼈대가 메시에 묶일 때의 기본 자세입니다. Blender 매뉴얼은 rest position이라고 씁니다.                                     |
| 컨트롤 리그(control rig), 변형 뼈(deform bone)        | 애니메이터가 잡는 조종용 뼈와, 메시를 실제로 움직이는 뼈입니다.                                                           |
| 스키닝(skinning)                                      | 메시를 뼈대에 묶어 뼈를 따라 휘게 하는 일입니다.                                                                          |
| 무게(weight), 정점 그룹(vertex group)                 | 정점이 어느 뼈를 얼마나 따라갈지 나타낸 값과, Blender에서 그 값을 뼈 이름별로 담는 곳입니다.                              |
| 웨이트 페인팅(weight painting)                        | 무게를 붓으로 칠해 정하는 방식입니다.                                                                                     |
| 영향 수(bone influences)                              | 정점 하나를 움직이는 뼈의 수입니다. glTF와 three.js에서는 보통 4개까지입니다.                                             |
| 역바인드 행렬(inverse bind matrix)                    | 묶을 때의 뼈 자세를 기억해, 뼈가 움직인 만큼만 정점을 옮기게 하는 행렬입니다. glTF의 스킨이 담습니다.                     |
| 셰이프 키(shape key), 모프 타깃(morph target)         | 같은 메시의 다른 모양을 저장해 두고 섞는 기능입니다. 블렌드 셰이프(blend shape)라고도 부릅니다.                           |
| 코렉티브 셰이프 키(corrective shape key)              | 관절이 굽을 때 찌그러지는 모양을 바로잡는 셰이프 키입니다.                                                                |
| 키프레임(keyframe)                                    | 특정 시각의 값을 기록한 점입니다. 그 사이는 보간으로 채웁니다.                                                            |
| 액션(action), 애니메이션 클립(clip)                   | 동작 하나의 키프레임 묶음입니다. Blender의 액션이 glTF의 애니메이션 하나가 되고, three.js에서는 `AnimationClip`이 됩니다. |
| NLA(nonlinear animation)                              | Blender에서 액션을 트랙에 쌓아 관리하는 편집기입니다. glTF로 여러 동작을 내보낼 때 씁니다.                                |
| 제자리 애니메이션(in place)                           | 뿌리 뼈가 움직이지 않는 동작입니다. 캐릭터의 위치는 코드가 옮깁니다.                                                      |
| 루트 모션(root motion)                                | 애니메이션 데이터가 캐릭터의 위치까지 옮기는 방식입니다.                                                                  |
| 리타기팅(retargeting)                                 | 한 캐릭터용으로 만든 동작을 뼈대나 비율이 다른 캐릭터에 옮겨 쓰는 일입니다.                                               |
| glTF, GLB                                             | Khronos가 정한 3D 파일 형식입니다. GLB는 모든 내용을 한 파일에 담은 이진 형식입니다.                                      |
| 스킨(skin)                                            | glTF에서 메시를 움직일 조인트 목록과 역바인드 행렬을 담은 객체입니다.                                                     |
| LOD(level of detail)                                  | 거리에 따라 바꿔 쓰는, 정밀도가 다른 모델들입니다.                                                                        |
| 프로토타입(prototype), 플레이스홀더(placeholder)      | 최종 에셋 전에 시험용으로 쓰는 임시 에셋입니다. Insomniac은 proto-model, Epic은 "gray box"라고 불렀습니다.                |
| 프록시(proxy)                                         | 무거운 최종 에셋 대신 쓰는 가벼운 대체물을 흔히 부르는 말입니다. 이 단계를 이 이름으로 정의한 1차 자료는 찾지 못했습니다. |

## 확인한 자료

**자료 1. Blender 매뉴얼: 모델링과 스컬프팅**
https://docs.blender.org/manual/en/latest/modeling/meshes/introduction.html, https://docs.blender.org/manual/en/latest/modeling/empties.html, https://docs.blender.org/manual/en/latest/modeling/meshes/retopology.html, https://docs.blender.org/manual/en/latest/modeling/modifiers/generate/multiresolution.html, https://docs.blender.org/manual/en/latest/modeling/modifiers/generate/decimate.html, https://docs.blender.org/manual/en/latest/sculpt_paint/sculpting/introduction/general.html, https://docs.blender.org/manual/en/latest/sculpt_paint/sculpting/introduction/brush.html

- 종류: Blender 공식 매뉴얼입니다. 이 컴퓨터의 Blender MCP 패키지에 든 같은 경로의 RST를 읽었습니다.
- 내용: 메시 모델링은 "roughly blocking out the shape using primitives"로 시작합니다. 엠프티는 "reference images, including blueprints or character sheets to model from"을 띄웁니다. Remeshing 쪽은 자동 리메시를 움직일 캐릭터의 면에 쓰지 말라고 하고, 리토폴로지는 손으로 한다고 적습니다. Multiresolution 쪽은 하이폴리의 세부를 로우폴리로 굽는 일이 게임 엔진용 작업에 "essential"이라고 적습니다. Decimate는 면 수를 줄입니다. 조각 모드는 붓 방식이고, Clay Strips 붓은 "Block out broad shapes"에 씁니다.
- 근거가 된 부분: 1번의 1~4, 12단계, "순서를 바꾸거나 건너뛰는 흔한 경우", 6번의 1~4, 12행.
- 믿을 만한 정도: 도구의 공식 매뉴얼입니다. 다만 docs.blender.org를 직접 열지 못해, 웹의 최신판과 문구가 조금 다를 수 있습니다.

**자료 2. Blender 매뉴얼: UV, 칠하기, 굽기**
https://docs.blender.org/manual/en/latest/modeling/meshes/uv/unwrapping/introduction.html, https://docs.blender.org/manual/en/latest/modeling/meshes/uv/unwrapping/seams.html, https://docs.blender.org/manual/en/latest/sculpt_paint/texture_paint/introduction.html, https://docs.blender.org/manual/en/latest/sculpt_paint/vertex_paint/introduction.html, https://docs.blender.org/manual/en/latest/render/cycles/baking.html

- 종류: Blender 공식 매뉴얼입니다(자료 1과 같은 방법으로 읽었습니다).
- 내용: UV 펼치기는 모양을 조금만 더 고치면 될 때 시작하기를 권합니다("when only minor adjustments to the geometry of your model are required"). 심은 펼칠 때 자르는 선이고, 3D로 칠하는 제작에서는 심의 문제가 줄어든다고 적습니다. Texture Paint는 3D 화면에서 UV를 거쳐 칠하고, 한 변이 2의 거듭제곱인 정사각형 그림에서 빠릅니다. Vertex Paint는 정점의 색을 칠합니다. Cycles 굽기는 "Baking requires a mesh to have a UV map"이고, 게임 엔진용 노멀 맵 굽기와 칠하기의 밑바탕으로 쓸 AO 굽기를 쓰임으로 들며, "Selected to Active"로 하이폴리에서 로우폴리로 굽습니다.
- 근거가 된 부분: 1번의 5~7단계, 2번의 표.
- 믿을 만한 정도: 자료 1과 같습니다.

**자료 3. Blender 매뉴얼: 아마추어, 스키닝, 웨이트 페인팅, 셰이프 키, Rigify**
https://docs.blender.org/manual/en/latest/animation/armatures/introduction.html, https://docs.blender.org/manual/en/latest/animation/armatures/skinning/introduction.html, https://docs.blender.org/manual/en/latest/animation/armatures/skinning/parenting.html, https://docs.blender.org/manual/en/latest/sculpt_paint/weight_paint/introduction.html, https://docs.blender.org/manual/en/latest/sculpt_paint/weight_paint/editing.html, https://docs.blender.org/manual/en/latest/animation/shape_keys/introduction.html, https://docs.blender.org/manual/en/latest/addons/rigging/rigify/introduction.html

- 종류: Blender 공식 매뉴얼입니다(자료 1과 같은 방법으로 읽었습니다).
- 내용: 아마추어와 "rest position", 스키닝의 정의와 Armature 모디파이어, "With Automatic Weights"의 뼈 열(bone heat) 계산과 손질이 필요한 경우, 웨이트 페인팅과 정점 그룹, "Limit Total"과 "Normalize All", 셰이프 키가 "morph targets or blend shapes"라고도 불린다는 점, Rigify가 컨트롤만 만들고 메시에 묶지는 않는다는 점입니다.
- 근거가 된 부분: 1번의 8~9단계, 4번의 무게 행, 6번의 9행.
- 믿을 만한 정도: 자료 1과 같습니다.

**자료 4. Blender 매뉴얼: glTF 2.0**
https://docs.blender.org/manual/en/latest/addons/import_export/scene_gltf2.html

- 종류: Blender 공식 매뉴얼의 glTF 가져오기·내보내기 쪽입니다(자료 1과 같은 방법으로 읽었습니다).
- 내용: 내보내기는 사각형과 다각형을 삼각형으로 바꾸고, UV가 끊긴 곳과 각진 모서리에서 정점이 늘 수 있습니다. 재질은 Principled BSDF에서 Base Color, Metallic, Roughness, AO, 노멀 맵, Emissive를 읽고, Base Color 입력이 비어 있으면 그 입력의 기본 색을 씁니다. Materials 옵션의 "Viewport"는 뷰포트 재질만 내보냅니다. 애니메이션은 활성 액션이거나 NLA에 넣어 둔 액션만 내보내고, 이름은 액션 이름입니다. "Export Deformation Bones only", "Bone influences", 셰이프 키, Draco 압축, JPEG와 WebP 옵션이 있습니다.
- 근거가 된 부분: 1번의 4, 7, 8, 11단계, 3번의 "더미를 앱에 이으려면", 4번의 표.
- 믿을 만한 정도: 자료 1과 같습니다.

**자료 5. Blender 5.3의 glTF 애드온 소스(`io_scene_gltf2` 5.3.43)**
`/Applications/Blender.app/Contents/Resources/5.3/scripts/addons_core/io_scene_gltf2/` (개발 저장소: https://github.com/KhronosGroup/glTF-Blender-IO)

- 종류: 이 컴퓨터에 설치된 Blender에 든 내보내기 애드온의 소스입니다.
- 내용: `__init__.py`의 기본값은 "Apply Modifiers" 꺼짐, "Bone Influences" 4, "Include All Bone Influences" 꺼짐, "Draco Mesh Compression" 꺼짐, "Optimize Animation Size" 켜짐, "Force Keeping Channels for Bones" 켜짐, 표본 굽기(sampling) 켜짐입니다. `blender/exp/animation/sampled/armature/keyframes.py`는 뼈의 값이 변하지 않아도 이 기본값에서는 키프레임 두 개를 남깁니다. `blender/exp/nodes.py`는 스킨을 내보낼 때 Armature 모디파이어를 잠시 끕니다. `blender/exp/primitive_extract.py`의 주석은 "For classic objects, shape keys are not preserved if we apply modifiers"입니다.
- 근거가 된 부분: 3번의 "더미를 앱에 이으려면", 4번의 표, 5번의 표와 "알아 둘 점".
- 믿을 만한 정도: 이 프로젝트가 쓰는 Blender 버전의 소스입니다.

**자료 6. Khronos, "glTF 2.0 Specification"**
https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc (읽기 좋은 판: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)

- 종류: 형식의 공식 명세입니다. main 브랜치의 원문을 받아 읽었습니다.
- 내용: `JOINTS_n`과 `WEIGHTS_n` 한 쌍이 정점당 뼈 4개를 담고, 클라이언트는 한 쌍만 지원해도 됩니다. 무게의 합 규칙이 있습니다. 모프 타깃 개수에는 상한이 없고 클라이언트는 "at least eight morphed attributes"를 지원해야 하며, 이름은 `extras.targetNames`에 두는 관례가 있고, 모프는 스키닝보다 먼저 적용됩니다. 스킨 메시는 메시를 둔 노드의 변환을 쓰지 않고, 조인트 노드의 이동과 크기는 스키닝으로 적용됩니다. 애니메이션은 노드의 이동, 회전, 크기와 모프 무게를 바꾸고, 실행 방식은 정하지 않으며, "`Walk`"와 "`Run`"처럼 동작마다 하나씩 담기를 권합니다. 이미지는 PNG와 JPEG이고, `COLOR_0`은 기본 색에 곱해집니다.
- 근거가 된 부분: 1번의 10단계, 2번의 버텍스 컬러 행, 4번의 표, 5번의 표.
- 믿을 만한 정도: 명세 원문입니다.

**자료 7. Khronos, `KHR_materials_unlit` 확장**
https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_materials_unlit/README.md

- 종류: glTF 공식 확장의 명세입니다.
- 내용: 쓰임새로 자원이 적은 모바일 기기, 빛 정보가 이미 들어 있는 사진 측량, "Stylized materials (such as "anime" or "hand-drawn" looks) in which lighting is undesirable for aesthetic reasons"를 듭니다.
- 근거가 된 부분: 2번의 "색과 그늘" 행.
- 믿을 만한 정도: 명세 원문입니다.

**자료 8. three.js r187 소스**
https://github.com/mrdoob/three.js/tree/r187 (저장소에 설치된 `three@0.187.0`의 같은 파일을 읽었습니다)

- 종류: 라이브러리 소스와 그 안의 문서 주석입니다.
- 내용: `examples/jsm/loaders/GLTFLoader.js`는 `JOINTS_0`, `WEIGHTS_0`만 `skinIndex`, `skinWeight`로 옮기고, `COLOR_0`이 있으면 재질의 `vertexColors`를 켜며, `extras.targetNames`로 `morphTargetDictionary`를 만듭니다. 머리 주석의 지원 확장 목록에는 Draco, meshopt, `KHR_mesh_quantization`, `KHR_texture_basisu`, `EXT_texture_webp`, `EXT_texture_avif`가 있고 LOD 확장은 없습니다. `src/renderers/shaders/ShaderChunk/skinbase_vertex.glsl.js`와 `skinning_vertex.glsl.js`는 정점마다 뼈 4개를 섞습니다. `src/objects/Skeleton.js`의 `computeBoneTexture`는 뼈 행렬을 텍스처에 담습니다. `src/renderers/webgl/WebGLMorphtargets.js`는 모프 데이터를 `DataArrayTexture`에 담습니다. `src/renderers/shaders/ShaderLib/meshphysical.glsl.js`는 모프를 스키닝보다 먼저 적용합니다. `src/animation/PropertyBinding.js`의 `findNode`는 뼈를 이름으로 찾고, `src/animation/PropertyMixer.js`의 `apply`는 섞은 값을 `binding.setValue`로 뼈의 속성에 씁니다. `src/animation/AnimationMixer.js`의 주석은 움직이는 오브젝트마다 믹서 하나를 쓰라고 적습니다. `examples/jsm/utils/SkeletonUtils.js`에는 `retargetClip`과 `preserveBonePositions` 옵션이 있습니다. `src/objects/LOD.js`는 거리별 메시 바꾸기를 합니다. `WebGLRenderer`는 `webgl2` 문맥만 만들고, `WebGLCapabilities`는 `MAX_TEXTURE_SIZE`를 읽습니다.
- 근거가 된 부분: 1번의 12단계, 2번의 버텍스 컬러 행, 3번의 "맞춰 둘 것", 4번과 5번의 표.
- 믿을 만한 정도: 이 프로젝트가 쓰는 버전의 소스입니다.

**자료 9. Blender Studio의 파이프라인 문서(GitHub 사본)**
원본: https://projects.blender.org/studio/blender-studio-tools (공개 문서: https://studio.blender.org/tools/). 읽은 사본: https://github.com/Warnakala/blender-studio-tools 의 `docs/pipeline-overview/asset-creation/rigging.md`, `docs/pipeline-overview/asset-creation/modeling.md`, `docs/archive/pipeline-proposal-2019/asset-publishing/character-pipeline-assistant.md`

- 종류: Blender Studio가 자기 제작 방식을 적은 문서입니다. 원본 사이트가 자동으로 열리지 않아, 같은 저장소를 GitHub에 옮겨 둔 사본(2023년 7월에 보관됨)을 읽었습니다.
- 내용: 리깅 문서는 모델링과 리토폴로지가 끝난 모델에서 CloudRig로 컨트롤 리그를 생성하는 것이 첫 단계이고, 이어서 손으로 웨이트 페인팅을 하고 코렉티브 셰이프 키를 만든다고 적습니다. 근육이나 물리 대신 "Just good old bones and shape key correctives"를 쓰고, 그 이유의 하나로 화풍을 듭니다. 모델링 문서는 "Stylized Character Creation Workflow" 영상으로만 연결됩니다. 캐릭터 파이프라인 제안서(Settlers, Sprite Fright)는 모델링, 리깅, 셰이딩 파일을 나눠 동시에 작업하고 합치며, 이 방식이 오브젝트 이름과 정점 순서가 바뀌지 않는 것에 기대므로 큰 변경 뒤에 쓴다고 적습니다.
- 근거가 된 부분: 1번의 흐름 아래 설명과 8~9단계, "순서를 바꾸거나 건너뛰는 흔한 경우", 2번의 리깅 행, 3번의 "맞춰 둘 것".
- 믿을 만한 정도: 스튜디오가 직접 쓴 1차 자료이지만 2023년 사본이고, 제안서는 "Legacy Documentation"으로 표시되어 있습니다. 지금의 studio.blender.org 문서와 다를 수 있습니다.

**자료 10. Godot Engine, "Godot Showcase - Dogwalk"**
https://godotengine.org/article/godot-showcase-dogwalk/

- 종류: Godot 공식 블로그가 Blender Studio의 Julien Kaspar, Simon Thommes와 나눈 인터뷰입니다(2025-07-15).
- 내용: 처음에 데모 환경을 "one big glTF"로 내보내 Godot에 넣어 보았고 "Everything just worked"였다고 말합니다(Simon Thommes). 애니메이터는 동작을 확인하려면 게임을 직접 해 봐야 했고("need to playtest the game to see the animations applied in action"), 게임 엔진으로 내보낼 리그에 익숙하지 않아 실수를 했다고 말합니다(Julien Kaspar). 캐릭터 제작 단계, 임시 캐릭터, 텍스처 방식은 다루지 않습니다.
- 근거가 된 부분: 1번의 11단계, 3번의 표.
- 믿을 만한 정도: 만든 사람이 직접 말한 1차 자료입니다.

**자료 11. Unity, "Preparing your own character"(Unity 5.3 매뉴얼)**
https://docs.unity3d.com/530/Documentation/Manual/Preparingacharacterfromscratch.html

- 종류: Unity의 옛 공식 매뉴얼입니다.
- 내용: "There are three main steps in creating an animated humanoid character from scratch: modelling, rigging and skinning."이라고 적습니다. T 자세로 모델링하기, 발을 원점에 두기, 엉덩이를 뼈의 뿌리로 두기, 자동으로 먼저 묶고 간단한 애니메이션으로 시험하기, 정점당 영향을 4개 이하로 두기를 권합니다.
- 근거가 된 부분: 1번의 4, 8, 9단계, 3번의 표, 6번의 다음 단계.
- 믿을 만한 정도: 도구 회사의 1차 자료이지만 옛 판(5.3)입니다. 최신판은 Humanoid 에셋 준비 문서로 바뀌었습니다.

**자료 12. Unity, "Creating models for optimal performance"(Unity 6.6 매뉴얼)**
https://docs.unity.com/en-us/engine/current/manual/assets-and-media/asset-types/models/creating-dccassets/modeling-optimized-characters

- 종류: Unity의 현재 공식 매뉴얼입니다.
- 내용: 캐릭터마다 Skinned Mesh Renderer를 하나만 쓰고(둘이면 그리는 시간이 대략 두 배), 재질은 되도록 적게 쓰고, 뼈는 적을수록 좋고, "a maximum of four influences per vertex"를 쓰라고 권합니다. 면 수의 구체적인 예산은 없습니다.
- 근거가 된 부분: 3번의 "더미를 앱에 이으려면", 4번의 표.
- 믿을 만한 정도: 도구 회사의 1차 자료이지만 Unity 엔진에 대한 권장입니다. three.js에 같은 수치가 맞는지는 확인하지 않았습니다.

**자료 13. Unity Blog, "Say hello to the new Starter Asset packages"**
https://unity.com/blog/games/say-hello-to-the-new-starter-asset-packages

- 종류: Unity Technologies의 공식 블로그 글입니다(Emma Vig, 2021-06-10).
- 내용: Starter Assets는 "a quick start into prototyping and building character controllers"를 위한 것이고, 3인칭 패키지에는 "an original armature, fully rigged with custom animations"가 있으며, 이것이 다른 캐릭터로 바꿔 끼우기를 쉽게 한다고 적습니다.
- 근거가 된 부분: 3번의 표.
- 믿을 만한 정도: 도구 회사의 1차 자료입니다.

**자료 14. Epic Games, "Using Retargeted Animations in Unreal Engine"(UE 5.9 문서)**
https://dev.epicgames.com/documentation/en-us/unreal-engine/using-retargeted-animations-in-unreal-engine

- 종류: Epic의 공식 문서입니다.
- 내용: 리타기팅은 "repurposing existing animations for use between multiple characters"입니다. 같은 뼈대를 쓰는 비율이 다른 캐릭터(작고 다부진 캐릭터, 크고 마른 캐릭터)에 리타기팅을 적용하면 "the differences in their proportions are taken out of the equation"이라고 적습니다. 뼈의 이동을 뼈대의 고정값에서 가져오게 하는 설정과, 골반은 키에 맞게 늘이고 줄이며 움직이게 하는 설정을 설명합니다.
- 근거가 된 부분: 1번의 "순서를 바꾸거나 건너뛰는 흔한 경우", 5번의 표.
- 믿을 만한 정도: 엔진 회사의 1차 자료입니다. Unreal의 기능이므로 three.js에는 같은 설정이 없습니다.

**자료 15. Epic Games, "Retargeting Bipeds with IK Rig in Unreal Engine"(UE 5.9 문서)**
https://dev.epicgames.com/documentation/en-us/unreal-engine/retargeting-bipeds-with-ik-rig-in-unreal-engine

- 종류: Epic의 공식 문서입니다.
- 내용: 예제의 원본 캐릭터로 Third Person Template의 Mannequin을 씁니다. "Make sure both characters have matching reference poses."라고 적고, T 자세와 A 자세가 다르면 한쪽의 리타기팅 자세를 맞추라고 합니다.
- 근거가 된 부분: 3번의 표와 "맞춰 둘 것".
- 믿을 만한 정도: 엔진 회사의 1차 자료입니다.

**자료 16. Epic Games, "Skeletal Mesh LODs in Unreal Engine"(UE 5.9 문서)**
https://dev.epicgames.com/documentation/en-us/unreal-engine/skeletal-mesh-lods-in-unreal-engine

- 종류: Epic의 공식 문서입니다.
- 내용: LOD는 "optimize gameplay"를 위한 모델 변형이고, "LOD 0 being the highest quality Mesh"이며, 외부 도구에서 만들거나 엔진에서 생성하고, LOD마다 뺄 뼈를 정할 수 있습니다.
- 근거가 된 부분: 1번의 12단계.
- 믿을 만한 정도: 엔진 회사의 1차 자료입니다.

**자료 17. Epic Games, "Root Motion in Unreal Engine"(UE 5.9 문서)**
https://dev.epicgames.com/documentation/en-us/unreal-engine/root-motion-in-unreal-engine

- 종류: Epic의 공식 문서입니다.
- 내용: 캐릭터의 이동은 흔히 이동 컴포넌트가 맡고 애니메이션은 그 위에 얹으며, 뿌리 뼈가 멈춘 애니메이션은 "play in place with no actual movement"라고 적습니다. 애니메이션 데이터로 캐릭터를 옮기는 방식이 루트 모션입니다.
- 근거가 된 부분: 1번의 10단계, 7번의 용어 표.
- 믿을 만한 정도: 엔진 회사의 1차 자료입니다.

**자료 18. GDC Vault, Jay Hosfelt(Epic Games), "Animation Bootcamp: Animation Prototyping for Games"(GDC 2014)**
https://gdcvault.com/play/1020032/Animation-Bootcamp-Animation-Prototyping-for (주최 측 매체의 소개: https://www.gamedeveloper.com/art/video-how-prototyping-can-help-animators-be-more-effective)

- 종류: GDC 발표의 공식 소개문입니다. 발표 영상은 보지 않았습니다.
- 내용: "You don't have many art assets yet, and the game designers can't wait for final art before finding the fun in the gameplay."라고 시작하고, "how can animators be effective in this prototype "gray box" phase of design?"을 묻고, "creating quick "gray box" animation assets for the designers that allow for quick iteration cycles"를 다룬다고 적습니다.
- 근거가 된 부분: 3번의 표와 이름에 대한 설명.
- 믿을 만한 정도: 발표자가 쓴 소개문이므로 1차 자료이지만, 발표의 구체적인 방법은 확인하지 못했습니다.

**자료 19. John Lally(Insomniac Games), "Giving Life to Ratchet & Clank: Enabling Complex Character Animations by Streamlining Processes"**
https://www.gamedeveloper.com/programming/giving-life-to-ratchet-clank-enabling-complex-character-animations-by-streamlining-processes

- 종류: Insomniac Games의 애니메이션 기술 감독이 자기 팀의 작업 방식을 쓴 글입니다(Game Developer, 2003-02-11).
- 내용: 캐릭터와 동작의 저해상도 프로토타입을 먼저 만들었고, 이 proto-character는 기본 도형으로 만들어 최종 모습과 대략만 닮았으며, 새 레벨에 넣어 애니메이션, 프로그래밍, 기획의 문제를 찾았고, 프로토타입 단계에서 타이밍을 다듬어 완성된 애니메이션을 다시 만드는 일을 피했다고 적습니다. 프로그래머와 기획자도 일찍 시작할 수 있었다고 적습니다.
- 근거가 된 부분: 3번의 표와 이름에 대한 설명.
- 믿을 만한 정도: 만든 사람이 직접 쓴 1차 자료입니다. 다만 2003년의 글이라 도구는 지금과 다릅니다.

**자료 20. Autodesk, "Using 2D reference images"(Maya 2020 Getting Started)**
https://help.autodesk.com/cloudhelp/2020/ENU/Maya-GettingStarted/files/GUID-297946F9-44E6-4FA8-B47D-7C6066C8F272.htm

- 종류: Autodesk의 공식 Maya 안내입니다.
- 내용: 정면, 옆면, 윗면 그림을 직교 시점에 깔아 모델의 실루엣과 선을 정하고, 두 그림은 맞춰 그려 높이가 같아야 한다고 적습니다.
- 근거가 된 부분: 1번의 1단계.
- 믿을 만한 정도: 도구 회사의 1차 자료입니다.

**자료 21. Adobe, "How to bake mesh maps"(Substance 3D Painter 문서)**
https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/baking/how-to-bake-mesh-maps

- 종류: Adobe의 공식 문서입니다(2026-10-08 수정).
- 내용: 굽기 모드는 스마트 재질에 쓸 메시 맵을 굽고, 고해상도 메시로 쓸 파일을 정할 수 있으며, "If you are not baking from a high-poly mesh, enable the Use Low Poly Mesh as High Poly Mesh checkbox instead."라고 적습니다.
- 근거가 된 부분: 1번의 6단계, "순서를 바꾸거나 건너뛰는 흔한 경우", 2번의 표.
- 믿을 만한 정도: 도구 회사의 1차 자료입니다. 페이지의 앞 100,000자만 읽었습니다.

**자료 22. 이 저장소와 열린 Blender 장면**
`packages/room-scene/src/models/rogue.glb`, `packages/room-scene/src/character.tsx`, `blender/character.py`, `docs/research/character-asset.md`, 열린 Blender 5.3의 `Dummy_1.6m`

- 종류: 이 프로젝트의 파일과, 읽기만 하는 코드로 본 Blender 장면입니다.
- 내용: `rogue.glb`(생성기 "Khronos glTF Blender I/O v1.7.33")는 메시 6개, 삼각형 4,263개, 재질 1개, PNG 한 장이고, `Idle`과 `Walking_A` 모두 조인트 41개마다 `translation`, `rotation`, `scale` 채널이 있습니다. `Dummy_1.6m`은 메시 13개, 삼각형 20,096개(모디파이어 적용 시 44,608개, 몸통에만 Subdivision), 뼈 17개, UV 레이어 0개, 정점 10,074개 모두 무게가 있고 정점당 뼈 최대 2개, 무게 합 1입니다. 재질 `Dummy_Body`, `Dummy_Eye`는 `diffuse_color`만 정했고 Principled BSDF의 Base Color는 (0.8, 0.8, 0.8)입니다. 장면의 액션은 Rogue의 `Idle`, `Walking_A`와 그 복사본뿐입니다. 1.0·1.3·1.9m 더미는 정점 수가 1.6m 더미와 달라서(왼팔 514개 대 1,186개) 지금의 스크립트보다 앞선 판으로 만든 것으로 보이고, 뼈대가 없습니다.
- 근거가 된 부분: 3번의 "맞춰 둘 것"과 "더미를 앱에 이으려면", 4번의 표, 5번의 표, 6번의 표.
- 믿을 만한 정도: 직접 센 값입니다. 장면은 스크립트를 다시 실행하면 바뀔 수 있습니다.

## 확인하지 못해 근거로 쓰지 않은 자료

- docs.blender.org, studio.blender.org, projects.blender.org: 자동으로 열면 HTTP 403을 돌려주었습니다. 매뉴얼은 로컬 RST로, Blender Studio 문서는 GitHub 사본으로 대신 읽었습니다. Blender Studio의 DOGWALK 제작 기록("Animations for DOGWALK" 등)과 asset pipeline 소개 글은 읽지 못했습니다.
- Blender Studio, "Stylized Character Workflow" 영상과 강좌: 제목만 확인했고 내용은 보지 못했습니다. 스타일라이즈드 캐릭터의 단계에 대한 가장 가까운 1차 자료일 수 있습니다.
- Valve, Dota 2 Workshop의 "Character Art Guide"와 "Color Texture Light Baking"(help.steampowered.com): 본문을 스크립트로 그리는 페이지라 제목만 읽혔고, 옛 PDF(media.steampowered.com)는 웹 페이지로 옮겼다는 안내뿐이었습니다. 검색 요약에는 게임 안의 빛이 약해 빛을 색 텍스처에 굽거나 칠한다는 내용이 있었으나, 원문을 보지 못해 쓰지 않았습니다. web.archive.org도 열 수 없었습니다.
- Riot Games의 League of Legends 개발 글(nexus.leagueoflegends.com): 주소가 첫 화면으로 넘어가 읽지 못했습니다. riotgames.com의 "Making League Champions"는 영상 소개뿐이었습니다. 검색 요약에는 콘셉트가 확정되기 전에 모델링을 시작한다는 내용이 있었으나 쓰지 않았습니다.
- Marit Cornelisse, "Procedural texturing for hand painted stylized character pipelines"(Game Developer, 2019): 핸드페인티드가 흔히 "albedo/diffuse maps only"로 노멀 맵 없이 쓰인다고 적지만, 스튜디오가 아닌 개인의 커뮤니티 블로그 글이라 근거로 쓰지 않았습니다.
- Polycount 토론과 80.lv 기사: 커뮤니티 글과 요약 기사라 근거로 쓰지 않았습니다.
- Ben Morgan의 ArtStation 블로그(리그를 proxy, low, high로 나누는 글): HTTP 403으로 열리지 않았습니다.
- 게임메카, 드림모션 이준영 대표 인터뷰(2025-12-01): 마이 리틀 퍼피의 털 표현에 연구를 많이 했고 걷기 애니메이션을 13번 다시 만들었다는 말은 있었지만, 모델링, 텍스처, 화풍을 만드는 단계는 다루지 않아 근거로 쓰지 않았습니다.
- 3면도(turnaround, model sheet)라는 용어의 정의: 도구 회사나 스튜디오의 1차 자료를 찾지 못했습니다. 검색에 나온 것은 AI 도구 회사의 블로그와 교육 기관의 글이었습니다.
- 게임의 캐릭터 꾸미기가 키를 바꾸는 방식: 스튜디오가 직접 밝힌 1차 자료를 찾지 못했습니다.
