# 아키텍처 문서

## 리팩토링 버전 구조

### 1. LLM API 유틸리티
```javascript
const callClaude = async (prompt, maxTokens) => {
  // Claude API 호출
}
```

### 2. Narrator (서술기)
이벤트를 받아서 몰입감 있는 서술로 변환
- `narrate(eventType, context)` - LLM 기반 서술
- `fallbackNarration(eventType, context)` - 대체 서술

### 3. Router (라우터)
자연어 입력을 액션 JSON으로 변환
- `parse(userInput, gameState)` - LLM 기반 파싱

### 4. Executor (실행기)
액션을 실행하고 이벤트 배열 반환
- `execute(actionData, gameState)` - 메인 실행 로직
- `calculateCombat(player, enemy)` - LLM 기반 전투 계산
- `checkLevelUp(newState)` - 레벨업 체크

## 데이터 흐름

```
사용자 입력: "적을 공격한다"
       ↓
Router.parse()
       ↓
{ action: "ATTACK", target: null, reason: "..." }
       ↓
Executor.execute()
       ↓
{ 
  newState: {...},
  events: [
    { type: "ATTACK_HIT", context: {...} },
    { type: "ENEMY_DEFEATED", context: {...} }
  ]
}
       ↓
for each event → Narrator.narrate()
       ↓
"당신의 검이 적의 갑옷을 관통합니다."
"적이 신음하며 쓰러집니다."
       ↓
게임 로그에 추가
```

## 이벤트 타입

### 전투
- ATTACK_HIT
- ATTACK_MISS
- ENEMY_ATTACK
- ENEMY_DEFEATED
- DEFEND

### 이동/탐색
- ROOM_ENTER
- SEARCH_SUCCESS
- REST

### 상호작용
- PROP_INTERACT
- PROP_BREAK
- ITEM_PICKUP
- ITEM_USE
- ITEM_FOUND
- ITEM_DROP

### 시스템
- LEVEL_UP
- PERK_UNLOCK
- MAX_LEVEL
- LEVEL_COMPLETE
- PLAYER_DEATH

### 특수
- FLEE_SUCCESS
- FLEE_FAIL
- TRAP_TRIGGERED

## 확장 방법

### 새 액션 추가
1. Router에 액션 타입 추가
2. Executor.execute()에 case 추가
3. 필요한 이벤트 타입 정의
4. Narrator에 fallback 추가

### 새 이벤트 타입 추가
1. Narrator.fallbackNarration()에 추가
2. LLM 프롬프트에 예시 추가

### 새 적 추가
적 데이터 구조:
```javascript
{
  name: "고블린",
  hp: 30,
  maxHp: 30,
  attack: 8,
  defense: 3,
  xp: 25,
  gold: 10
}
```
