import React, { useState, useEffect, useRef } from 'react';
import { Sword, Shield, Heart, Zap, ChevronRight } from 'lucide-react';

const DarkDungeonRoguelike = () => {
  const [gameState, setGameState] = useState({
    currentLevel: "Level_Test_A",
    player: {
      name: "전사",
      level: 1,
      xp: 0,
      xpToNextLevel: 100,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      attack: 15,
      defense: 10,
      activeSkills: [],
      maxActiveSkills: 2,
      perks: [],
      maxPerks: 1,
      equipment: {
        head: null,
        chest: null,
        legs: null,
        feet: null,
        hands: null,
        back: null,
        ring1: null,
        ring2: null,
        necklace: null
      },
      inventory: [
        { id: 1, name: "철제 검", type: "weapon", damage: 15 },
        { id: 2, name: "체력 물약", type: "consumable", heal: 30, count: 2 }
      ],
      gold: 50
    },
    currentRoom: {
      number: 0,
      maxRooms: 3,
      description: "당신은 테스트 던전의 입구에 서 있습니다. 앞으로 세 개의 방이 당신을 기다리고 있습니다.",
      type: "entrance",
      enemy: null,
      loot: null,
      explored: false,
      props: [],
      worldItems: []
    },
    inCombat: false,
    gameLog: [],
    isAlive: true,
    levelComplete: false
  });

  const [inputText, setInputText] = useState("");
  const [suggestedActions, setSuggestedActions] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState.gameLog]);

  const callClaude = async (prompt, maxTokens = 500) => {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: maxTokens,
          messages: [{ role: "user", content: prompt }]
        })
      });
      const data = await response.json();
      let responseText = data.content[0].text.trim();
      responseText = responseText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      return responseText;
    } catch (error) {
      console.error("Claude API error:", error);
      throw error;
    }
  };

  const Narrator = {
    async narrate(eventType, context) {
      const prompt = `당신은 Dark and Darker 스타일의 던전 크롤러 게임의 서술자입니다.
아래 게임 이벤트를 몰입감 있고 분위기 있는 한국어로 서술해주세요.

이벤트 타입: ${eventType}
컨텍스트: ${JSON.stringify(context, null, 2)}

서술 가이드:
- 짧고 임팩트 있게 (1-2문장)
- 어두운 판타지 분위기
- 플레이어 시점 2인칭 ("당신은...")
- 구체적인 수치는 별도로 표시되므로 생략

예시:
- ATTACK_HIT: "당신의 검이 적의 갑옷을 관통합니다."
- ATTACK_MISS: "검이 허공을 가르며 적을 빗나갑니다."
- ENEMY_DEFEATED: "적이 신음하며 쓰러집니다."
- ROOM_ENTER: "어둠 속에서 무언가가 움직이는 소리가 들립니다."
- TRAP_TRIGGERED: "발밑에서 날카로운 소리와 함께 함정이 작동합니다!"

반드시 유효한 JSON으로만 응답하세요:
{
  "narration": "서술 텍스트"
}`;

      try {
        const response = await callClaude(prompt, 300);
        const parsed = JSON.parse(response);
        return parsed.narration;
      } catch (error) {
        return this.fallbackNarration(eventType, context);
      }
    },

    fallbackNarration(eventType, context) {
      const fallbacks = {
        ATTACK_HIT: "공격이 적중합니다.",
        ATTACK_MISS: "공격이 빗나갑니다.",
        ENEMY_DEFEATED: "적을 물리쳤습니다.",
        ENEMY_ATTACK: "적의 공격이 당신을 강타합니다.",
        ROOM_ENTER: "새로운 방에 들어섭니다.",
        PROP_INTERACT: "상호작용합니다.",
        PROP_BREAK: "오브젝트를 부숩니다.",
        ITEM_PICKUP: "아이템을 획득합니다.",
        TRAP_TRIGGERED: "함정이 발동됩니다!",
        LEVEL_UP: "레벨이 상승합니다!",
        DEFEND: "방어 자세를 취합니다.",
        ITEM_USE: "물약을 사용합니다.",
        REST: "잠시 휴식을 취합니다.",
        FLEE_SUCCESS: "성공적으로 도망쳤습니다.",
        FLEE_FAIL: "도망치는데 실패했습니다!",
        SEARCH_SUCCESS: "방을 탐색했습니다.",
        LEVEL_COMPLETE: "레벨을 완료했습니다!",
        PLAYER_DEATH: "당신은 전사했습니다...",
        PERK_UNLOCK: "새로운 Perk 슬롯이 해금되었습니다!",
        MAX_LEVEL: "최대 레벨에 도달했습니다!",
        ITEM_FOUND: "아이템을 발견했습니다.",
        ITEM_DROP: "아이템이 바닥에 떨어졌습니다."
      };
      return fallbacks[eventType] || "무언가 일어났습니다.";
    }
  };

  const Router = {
    async parse(userInput, gameState) {
      const prompt = `당신은 던전 크롤러 게임의 액션 파서입니다. 플레이어의 자연어 입력을 구조화된 액션으로 변환하세요.

플레이어 입력: "${userInput}"

현재 게임 상태:
- 전투 중: ${gameState.inCombat ? '예' : '아니오'}
${gameState.currentRoom.enemy ? `- 적: ${gameState.currentRoom.enemy.name}` : ''}
- 방 탐색 완료: ${gameState.currentRoom.explored ? '예' : '아니오'}
- 방의 프롭: ${gameState.currentRoom.props.map(p => p.name).join(', ') || '없음'}
- 바닥 아이템: ${gameState.currentRoom.worldItems.map(i => i.name).join(', ') || '없음'}

사용 가능한 액션:
- ATTACK: 적 공격
- DEFEND: 방어 자세
- USE_ITEM: 아이템 사용 (target: 아이템명)
- MOVE_FORWARD: 다음 방으로 이동
- SEARCH: 방 탐색
- REST: 휴식
- FLEE: 도망
- INTERACT_PROP: 프롭 상호작용 (target: 프롭명)
- BREAK_PROP: 프롭 부수기 (target: 프롭명)
- PICKUP: 아이템 줍기 (target: 아이템명)

반드시 유효한 JSON으로만 응답하세요:
{
  "action": "ACTION_TYPE",
  "target": "대상명_또는_null",
  "reason": "해석 이유"
}`;

      try {
        const response = await callClaude(prompt, 300);
        return JSON.parse(response);
      } catch (error) {
        console.error("Router parse error:", error);
        return { action: "INVALID", target: null, reason: "명령을 이해할 수 없습니다" };
      }
    }
  };

  const Executor = {
    async execute(actionData, gameState) {
      const { action, target } = actionData;
      let newState = JSON.parse(JSON.stringify(gameState));
      let events = [];

      switch (action) {
        case "ATTACK":
          if (!newState.inCombat || !newState.currentRoom.enemy) {
            events.push({ type: "ERROR", message: "공격할 대상이 없습니다." });
            break;
          }

          const combatResult = await this.calculateCombat(newState.player, newState.currentRoom.enemy);
          
          newState.currentRoom.enemy.hp -= combatResult.playerDamage;
          events.push({ 
            type: combatResult.playerDamage > 0 ? "ATTACK_HIT" : "ATTACK_MISS",
            context: { damage: combatResult.playerDamage, enemy: newState.currentRoom.enemy.name }
          });

          if (newState.currentRoom.enemy.hp <= 0) {
            const xp = newState.currentRoom.enemy.xp || 0;
            const gold = newState.currentRoom.enemy.gold || 0;
            
            events.push({ 
              type: "ENEMY_DEFEATED", 
              context: { enemy: newState.currentRoom.enemy.name, xp, gold }
            });
            
            newState.player.xp += xp;
            newState.player.gold += gold;
            newState.inCombat = false;
            newState.currentRoom.enemy = null;
            
            const levelUpEvents = this.checkLevelUp(newState);
            events.push(...levelUpEvents);
          } else {
            newState.player.hp -= combatResult.enemyDamage;
            events.push({ 
              type: "ENEMY_ATTACK",
              context: { damage: combatResult.enemyDamage, enemy: newState.currentRoom.enemy.name }
            });

            if (newState.player.hp <= 0) {
              newState.player.hp = 0;
              newState.isAlive = false;
              events.push({ type: "PLAYER_DEATH", context: {} });
            }
          }
          break;

        case "DEFEND":
          if (!newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중이 아닙니다." });
            break;
          }
          
          const reducedDamage = Math.max(0, Math.floor((newState.currentRoom.enemy.attack - newState.player.defense * 1.5) * 0.5));
          newState.player.hp -= reducedDamage;
          events.push({ 
            type: "DEFEND", 
            context: { damage: reducedDamage, enemy: newState.currentRoom.enemy.name }
          });

          if (newState.player.hp <= 0) {
            newState.player.hp = 0;
            newState.isAlive = false;
            events.push({ type: "PLAYER_DEATH", context: {} });
          }
          break;

        case "USE_ITEM":
          const potion = newState.player.inventory.find(i => i.type === 'consumable' && i.count > 0);
          if (!potion) {
            events.push({ type: "ERROR", message: "사용할 물약이 없습니다!" });
            break;
          }

          const healAmount = Math.min(potion.heal, newState.player.maxHp - newState.player.hp);
          newState.player.hp += healAmount;
          potion.count--;
          
          if (potion.count === 0) {
            newState.player.inventory = newState.player.inventory.filter(i => i.id !== potion.id);
          }
          
          events.push({ type: "ITEM_USE", context: { item: potion.name, heal: healAmount } });

          if (newState.inCombat && newState.currentRoom.enemy) {
            const enemyDamage = Math.max(1, newState.currentRoom.enemy.attack - newState.player.defense + Math.floor(Math.random() * 4) - 2);
            newState.player.hp -= enemyDamage;
            events.push({ type: "ENEMY_ATTACK", context: { damage: enemyDamage, enemy: newState.currentRoom.enemy.name } });
            
            if (newState.player.hp <= 0) {
              newState.player.hp = 0;
              newState.isAlive = false;
              events.push({ type: "PLAYER_DEATH", context: {} });
            }
          }
          break;

        case "MOVE_FORWARD":
          if (newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중에는 떠날 수 없습니다!" });
            break;
          }

          if (newState.currentRoom.number >= newState.currentRoom.maxRooms) {
            newState.levelComplete = true;
            events.push({ type: "LEVEL_COMPLETE", context: { level: newState.currentLevel } });
            break;
          }

          newState.currentRoom.number++;
          const roomNum = newState.currentRoom.number;
          
          newState.currentRoom.description = `방 ${roomNum}: 조용한 방입니다.`;
          newState.currentRoom.explored = false;
          newState.currentRoom.enemy = null;
          newState.currentRoom.props = [];
          newState.currentRoom.worldItems = [];
          newState.inCombat = false;
          
          events.push({ type: "ROOM_ENTER", context: { roomNumber: roomNum } });
          break;

        case "SEARCH":
          if (newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중에는 탐색할 수 없습니다!" });
            break;
          }

          if (newState.currentRoom.explored) {
            events.push({ type: "ERROR", message: "이미 탐색한 방입니다." });
            break;
          }

          newState.currentRoom.explored = true;
          
          const goldFound = Math.floor(Math.random() * 20) + 5;
          newState.player.gold += goldFound;
          events.push({ type: "SEARCH_SUCCESS", context: { gold: goldFound } });
          break;

        case "REST":
          if (newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중에는 휴식할 수 없습니다!" });
            break;
          }

          const staminaRecover = Math.min(30, newState.player.maxStamina - newState.player.stamina);
          const hpRecover = Math.min(15, newState.player.maxHp - newState.player.hp);
          
          newState.player.stamina += staminaRecover;
          newState.player.hp += hpRecover;
          
          events.push({ type: "REST", context: { hp: hpRecover, stamina: staminaRecover } });
          break;

        case "FLEE":
          if (!newState.inCombat) {
            events.push({ type: "ERROR", message: "도망칠 대상이 없습니다!" });
            break;
          }

          const fleeChance = Math.random();
          if (fleeChance < 0.6) {
            newState.inCombat = false;
            newState.currentRoom.enemy = null;
            if (newState.currentRoom.number > 0) {
              newState.currentRoom.number--;
            }
            events.push({ type: "FLEE_SUCCESS", context: {} });
          } else {
            const enemyDamage = Math.max(1, newState.currentRoom.enemy.attack - newState.player.defense + Math.floor(Math.random() * 4));
            newState.player.hp -= enemyDamage;
            events.push({ type: "FLEE_FAIL", context: { damage: enemyDamage } });
            
            if (newState.player.hp <= 0) {
              newState.player.hp = 0;
              newState.isAlive = false;
              events.push({ type: "PLAYER_DEATH", context: {} });
            }
          }
          break;

        case "INTERACT_PROP":
          if (newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중에는 프롭과 상호작용할 수 없습니다!" });
            break;
          }

          const propToInteract = newState.currentRoom.props.find(p => 
            p.name.toLowerCase().includes(target?.toLowerCase() || "") && p.interactable && !p.interacted
          );

          if (!propToInteract) {
            events.push({ type: "ERROR", message: "상호작용할 수 있는 프롭이 없습니다." });
            break;
          }

          propToInteract.interacted = true;
          events.push({ type: "PROP_INTERACT", context: { prop: propToInteract.name } });

          if (propToInteract.type === "chest" && propToInteract.inventory?.length > 0) {
            propToInteract.inventory.forEach(item => {
              events.push({ type: "ITEM_FOUND", context: { item: item.name } });
            });
          }
          break;

        case "BREAK_PROP":
          if (newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중에는 프롭을 부술 수 없습니다!" });
            break;
          }

          const propToBreak = newState.currentRoom.props.find(p => 
            p.name.toLowerCase().includes(target?.toLowerCase() || "") && p.breakable && !p.broken
          );

          if (!propToBreak) {
            events.push({ type: "ERROR", message: "부술 수 있는 프롭이 없습니다." });
            break;
          }

          propToBreak.broken = true;
          events.push({ type: "PROP_BREAK", context: { prop: propToBreak.name } });

          if (propToBreak.inventory?.length > 0) {
            propToBreak.inventory.forEach(item => {
              newState.currentRoom.worldItems.push(item);
              events.push({ type: "ITEM_DROP", context: { item: item.name } });
            });
            propToBreak.inventory = [];
          }
          break;

        case "PICKUP":
          if (newState.inCombat) {
            events.push({ type: "ERROR", message: "전투 중에는 아이템을 주울 수 없습니다!" });
            break;
          }

          let itemToPickup = newState.currentRoom.worldItems.find(i => 
            i.name.toLowerCase().includes(target?.toLowerCase() || "")
          );

          if (!itemToPickup) {
            for (let prop of newState.currentRoom.props) {
              if (prop.interacted && prop.inventory?.length > 0) {
                itemToPickup = prop.inventory.find(i => 
                  i.name.toLowerCase().includes(target?.toLowerCase() || "")
                );
                if (itemToPickup) {
                  prop.inventory = prop.inventory.filter(i => i !== itemToPickup);
                  break;
                }
              }
            }
          } else {
            newState.currentRoom.worldItems = newState.currentRoom.worldItems.filter(i => i !== itemToPickup);
          }

          if (!itemToPickup) {
            events.push({ type: "ERROR", message: "그런 아이템을 찾을 수 없습니다." });
            break;
          }

          if (itemToPickup.type === "gold") {
            newState.player.gold += itemToPickup.amount;
          } else if (itemToPickup.type === "consumable") {
            const existing = newState.player.inventory.find(i => i.name === itemToPickup.name);
            if (existing) {
              existing.count = (existing.count || 1) + (itemToPickup.count || 1);
            } else {
              newState.player.inventory.push({ ...itemToPickup, id: Date.now() });
            }
          } else {
            newState.player.inventory.push({ ...itemToPickup, id: Date.now() });
          }

          events.push({ type: "ITEM_PICKUP", context: { item: itemToPickup.name } });
          break;

        default:
          events.push({ type: "ERROR", message: "알 수 없는 명령입니다." });
      }

      return { newState, events };
    },

    async calculateCombat(player, enemy) {
      const prompt = `던전 크롤러 게임의 전투 시스템입니다. 전투 결과를 계산하세요.

플레이어:
- 공격력: ${player.attack}
- 방어력: ${player.defense}

적:
- 이름: ${enemy.name}
- 공격력: ${enemy.attack}
- 방어력: ${enemy.defense}

계산 규칙:
- 플레이어 피해 = (플레이어 공격력 - 적 방어력) + 랜덤(-2~2)
- 적 피해 = (적 공격력 - 플레이어 방어력) + 랜덤(-2~2)
- 최소 피해는 1
- 10% 확률로 크리티컬 (피해 1.5배)

반드시 유효한 JSON으로만 응답하세요:
{
  "playerDamage": 숫자,
  "enemyDamage": 숫자,
  "playerCritical": true_or_false,
  "enemyCritical": true_or_false
}`;

      try {
        const response = await callClaude(prompt, 200);
        return JSON.parse(response);
      } catch (error) {
        return {
          playerDamage: Math.max(1, player.attack - enemy.defense + Math.floor(Math.random() * 5) - 2),
          enemyDamage: Math.max(1, enemy.attack - player.defense + Math.floor(Math.random() * 4) - 2),
          playerCritical: false,
          enemyCritical: false
        };
      }
    },

    checkLevelUp(newState) {
      const MAX_LEVEL = 20;
      const events = [];

      while (newState.player.xp >= newState.player.xpToNextLevel && newState.player.level < MAX_LEVEL) {
        newState.player.xp -= newState.player.xpToNextLevel;
        newState.player.level++;
        newState.player.xpToNextLevel = Math.floor(newState.player.xpToNextLevel * 1.5);
        
        newState.player.maxHp += 10;
        newState.player.hp = newState.player.maxHp;
        newState.player.maxStamina += 10;
        newState.player.stamina = newState.player.maxStamina;
        newState.player.attack += 2;
        newState.player.defense += 1;
        
        events.push({ type: "LEVEL_UP", context: { level: newState.player.level } });
        
        if (newState.player.level === 5) {
          newState.player.maxPerks = 2;
          events.push({ type: "PERK_UNLOCK", context: { slots: 2 } });
        } else if (newState.player.level === 10) {
          newState.player.maxPerks = 3;
          events.push({ type: "PERK_UNLOCK", context: { slots: 3 } });
        } else if (newState.player.level === 15) {
          newState.player.maxPerks = 4;
          events.push({ type: "PERK_UNLOCK", context: { slots: 4 } });
        }
      }

      if (newState.player.level === MAX_LEVEL) {
        newState.player.xp = 0;
        events.push({ type: "MAX_LEVEL", context: {} });
      }

      return events;
    }
  };

  const addLog = (message, type = "normal") => {
    setGameState(prev => ({
      ...prev,
      gameLog: [...prev.gameLog, { message, type, timestamp: Date.now() }]
    }));
  };

  const generateActionSuggestions = async (state) => {
    setIsProcessing(true);
    try {
      const prompt = `당신은 던전 크롤러 게임의 AI입니다. 플레이어를 위한 정확히 3개의 행동 제안을 생성하세요.

현재 상태:
- 전투 중: ${state.inCombat ? '예' : '아니오'}
${state.currentRoom.enemy ? `- 적: ${state.currentRoom.enemy.name}` : ''}
- 프롭: ${state.currentRoom.props.map(p => p.name).join(', ') || '없음'}
- 바닥 아이템: ${state.currentRoom.worldItems.map(i => i.name).join(', ') || '없음'}

짧은 한국어 문구 3개 (3-7단어):

반드시 유효한 JSON으로만 응답:
{
  "actions": ["행동1", "행동2", "행동3"]
}`;

      const response = await callClaude(prompt, 300);
      const suggestions = JSON.parse(response);
      setSuggestedActions(suggestions.actions || []);
    } catch (error) {
      if (state.inCombat) {
        setSuggestedActions(["적을 공격한다", "방어 자세를 취한다", "물약을 사용한다"]);
      } else {
        setSuggestedActions(["앞으로 나아간다", "방을 수색한다", "잠시 휴식한다"]);
      }
    }
    setIsProcessing(false);
  };

  useEffect(() => {
    generateActionSuggestions(gameState);
  }, [gameState.inCombat, gameState.currentRoom.number]);

  const handleAction = async (userInput) => {
    if (!gameState.isAlive || gameState.levelComplete) return;

    setIsProcessing(true);
    addLog(`> ${userInput}`, "player");

    try {
      const actionData = await Router.parse(userInput, gameState);
      
      if (actionData.action === "INVALID") {
        addLog(actionData.reason, "error");
        setIsProcessing(false);
        return;
      }

      const { newState, events } = await Executor.execute(actionData, gameState);

      for (const event of events) {
        if (event.type === "ERROR") {
          addLog(event.message, "error");
        } else {
          const narration = await Narrator.narrate(event.type, event.context);
          
          let logType = "normal";
          if (event.type.includes("ATTACK") || event.type.includes("COMBAT")) logType = "combat";
          if (event.type.includes("DAMAGE") || event.type.includes("DEATH")) logType = "damage";
          if (event.type.includes("HEAL") || event.type.includes("REST")) logType = "heal";
          if (event.type.includes("DEFEATED") || event.type.includes("SUCCESS")) logType = "success";
          if (event.type.includes("ITEM") || event.type.includes("GOLD")) logType = "loot";
          if (event.type.includes("LEVEL")) logType = "success";
          
          addLog(narration, logType);
          
          if (event.context.damage !== undefined) {
            addLog(`(${event.context.damage} 피해)`, logType);
          }
          if (event.context.heal !== undefined) {
            addLog(`(${event.context.heal} HP 회복)`, logType);
          }
          if (event.context.gold !== undefined) {
            addLog(`(${event.context.gold} 골드)`, "loot");
          }
          if (event.context.xp !== undefined) {
            addLog(`(${event.context.xp} 경험치)`, "success");
          }
        }
      }

      setGameState(newState);
      setTimeout(() => generateActionSuggestions(newState), 500);
      
    } catch (error) {
      console.error("Action handling error:", error);
      addLog("오류가 발생했습니다.", "error");
    }
    
    setIsProcessing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    const input = inputText;
    setInputText("");
    await handleAction(input);
  };

  const handleSuggestionClick = async (suggestion) => {
    if (isProcessing) return;
    await handleAction(suggestion);
  };

  const resetGame = () => {
    setGameState({
      currentLevel: "Level_Test_A",
      player: {
        name: "전사",
        level: 1,
        xp: 0,
        xpToNextLevel: 100,
        hp: 100,
        maxHp: 100,
        stamina: 100,
        maxStamina: 100,
        attack: 15,
        defense: 10,
        activeSkills: [],
        maxActiveSkills: 2,
        perks: [],
        maxPerks: 1,
        equipment: {
          head: null,
          chest: null,
          legs: null,
          feet: null,
          hands: null,
          back: null,
          ring1: null,
          ring2: null,
          necklace: null
        },
        inventory: [
          { id: 1, name: "철제 검", type: "weapon", damage: 15 },
          { id: 2, name: "체력 물약", type: "consumable", heal: 30, count: 2 }
        ],
        gold: 50
      },
      currentRoom: {
        number: 0,
        maxRooms: 3,
        description: "당신은 테스트 던전의 입구에 서 있습니다. 앞으로 세 개의 방이 당신을 기다리고 있습니다.",
        type: "entrance",
        enemy: null,
        loot: null,
        explored: false,
        props: [],
        worldItems: []
      },
      inCombat: false,
      gameLog: [],
      isAlive: true,
      levelComplete: false
    });
    setSuggestedActions([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-800 to-black text-gray-100 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 mb-4 shadow-2xl">
          <h1 className="text-3xl font-bold text-center text-amber-500 mb-2">어둠의 던전 탐험 (리팩토링)</h1>
          <p className="text-center text-gray-400 text-sm">LLM 기반 로그라이크 - Router/Executor/Narrator 분리</p>
        </div>

        <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 mb-4 shadow-lg">
          <div className="mb-3 pb-3 border-b border-gray-700">
            <div className="flex justify-between items-center">
              <span className="text-xl font-bold text-amber-400">레벨 {gameState.player.level}/20</span>
              <span className="text-sm text-gray-400">
                XP: {gameState.player.xp}/{gameState.player.xpToNextLevel}
              </span>
            </div>
            <div className="mt-2 bg-gray-900 rounded-full h-2">
              <div 
                className="bg-amber-500 h-2 rounded-full transition-all"
                style={{ width: `${(gameState.player.xp / gameState.player.xpToNextLevel) * 100}%` }}
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-2">
              <Heart className="text-red-500" size={20} />
              <div>
                <div className="text-xs text-gray-400">체력</div>
                <div className="text-lg font-bold">{gameState.player.hp}/{gameState.player.maxHp}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="text-yellow-500" size={20} />
              <div>
                <div className="text-xs text-gray-400">스태미나</div>
                <div className="text-lg font-bold">{gameState.player.stamina}/{gameState.player.maxStamina}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Sword className="text-blue-400" size={20} />
              <div>
                <div className="text-xs text-gray-400">공격력</div>
                <div className="text-lg font-bold">{gameState.player.attack}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="text-green-400" size={20} />
              <div>
                <div className="text-xs text-gray-400">방어력</div>
                <div className="text-lg font-bold">{gameState.player.defense}</div>
              </div>
            </div>
          </div>
          
          <div className="mt-3 pt-3 border-t border-gray-700">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-400">
                {gameState.currentLevel} - {gameState.currentRoom.number === 0 ? '입구' : `방 ${gameState.currentRoom.number}/${gameState.currentRoom.maxRooms}`}
              </span>
              <span className="text-sm text-gray-400">골드: {gameState.player.gold}</span>
              <span className="text-sm text-gray-400">
                물약: {gameState.player.inventory.find(i => i.type === 'consumable')?.count || 0}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 mb-4 shadow-lg">
          <div className="text-gray-300 mb-3">{gameState.currentRoom.description}</div>
          
          {gameState.currentRoom.enemy && (
            <div className="bg-red-900 bg-opacity-30 border border-red-700 rounded p-3 mb-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-red-400">{gameState.currentRoom.enemy.name}</span>
                <span className="text-red-300">
                  HP: {gameState.currentRoom.enemy.hp}/{gameState.currentRoom.enemy.maxHp}
                </span>
              </div>
            </div>
          )}
          
          {gameState.currentRoom.props.length > 0 && (
            <div className="mb-3">
              <div className="text-sm text-gray-400 mb-2">방의 오브젝트:</div>
              <div className="space-y-1">
                {gameState.currentRoom.props.map((prop, idx) => (
                  <div key={idx} className="bg-blue-900 bg-opacity-20 border border-blue-700 rounded px-3 py-2 text-sm">
                    <span className="text-blue-300">{prop.name}</span>
                    {prop.broken && <span className="text-gray-500 ml-2">(부서짐)</span>}
                    {prop.interacted && !prop.broken && <span className="text-green-400 ml-2">(열림)</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {gameState.currentRoom.worldItems.length > 0 && (
            <div>
              <div className="text-sm text-gray-400 mb-2">바닥의 아이템:</div>
              <div className="space-y-1">
                {gameState.currentRoom.worldItems.map((item, idx) => (
                  <div key={idx} className="bg-yellow-900 bg-opacity-20 border border-yellow-700 rounded px-3 py-2 text-sm text-yellow-300">
                    {item.name} {item.count && `x${item.count}`}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 mb-4 shadow-lg h-64 overflow-y-auto">
          {gameState.gameLog.length === 0 ? (
            <div className="text-gray-500 text-center italic">당신의 여정이 시작됩니다...</div>
          ) : (
            gameState.gameLog.map((log, idx) => (
              <div
                key={idx}
                className={`mb-2 ${
                  log.type === 'player' ? 'text-cyan-400 font-semibold' :
                  log.type === 'combat' ? 'text-orange-400' :
                  log.type === 'damage' ? 'text-red-400' :
                  log.type === 'heal' ? 'text-green-400' :
                  log.type === 'success' ? 'text-emerald-400' :
                  log.type === 'loot' ? 'text-yellow-400' :
                  log.type === 'error' ? 'text-red-300' :
                  'text-gray-300'
                }`}
              >
                {log.message}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>

        {!gameState.isAlive && (
          <div className="bg-red-900 border-2 border-red-600 rounded-lg p-6 mb-4 text-center shadow-2xl">
            <h2 className="text-3xl font-bold text-red-300 mb-4">전사</h2>
            <p className="text-gray-300 mb-4">당신의 모험이 끝났습니다.</p>
            <button
              onClick={resetGame}
              className="bg-red-700 hover:bg-red-600 text-white font-bold py-2 px-6 rounded transition-colors"
            >
              다시 시도
            </button>
          </div>
        )}

        {gameState.levelComplete && gameState.isAlive && (
          <div className="bg-green-900 border-2 border-green-600 rounded-lg p-6 mb-4 text-center shadow-2xl">
            <h2 className="text-3xl font-bold text-green-300 mb-4">레벨 완료!</h2>
            <p className="text-gray-300 mb-4">{gameState.currentLevel}을(를) 완료했습니다!</p>
            <button
              onClick={resetGame}
              className="bg-green-700 hover:bg-green-600 text-white font-bold py-2 px-6 rounded transition-colors"
            >
              다시 플레이
            </button>
          </div>
        )}

        {gameState.isAlive && !gameState.levelComplete && suggestedActions.length > 0 && (
          <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 mb-4 shadow-lg">
            <div className="text-xs text-gray-400 mb-2">AI 추천 행동:</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {suggestedActions.map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSuggestionClick(action)}
                  disabled={isProcessing}
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:from-gray-600 disabled:to-gray-600 text-white font-medium py-3 px-4 rounded transition-all flex items-center justify-center gap-2 text-sm"
                >
                  <ChevronRight size={16} />
                  {action}
                </button>
              ))}
            </div>
          </div>
        )}

        {gameState.isAlive && !gameState.levelComplete && (
          <form onSubmit={handleSubmit} className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 shadow-lg">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="무엇을 하시겠습니까? (예: '방을 탐색한다', '앞으로 간다')"
                disabled={isProcessing}
                className="flex-1 bg-gray-900 border border-gray-600 rounded px-4 py-2 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isProcessing || !inputText.trim()}
                className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-600 text-white font-bold py-2 px-6 rounded transition-colors"
              >
                {isProcessing ? '처리 중...' : '실행'}
              </button>
            </div>
            <div className="mt-2 text-xs text-gray-500">
              팁: LLM이 라우팅, 실행, 서술을 담당합니다. 자연스럽게 입력하세요.
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default DarkDungeonRoguelike;
