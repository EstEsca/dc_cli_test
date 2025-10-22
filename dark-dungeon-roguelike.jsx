import React, { useState, useEffect, useRef } from 'react';
import { Sword, Shield, Heart, Zap, ChevronRight } from 'lucide-react';

const DarkDungeonRoguelike = () => {
  const [gameState, setGameState] = useState({
    currentLevel: "Level_Test_A", // 현재 레벨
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
      // 스킬 시스템
      activeSkills: [], // 최대 2개
      maxActiveSkills: 2,
      perks: [], // 레벨별 해금: 1레벨(1개), 5레벨(2개), 10레벨(3개), 15레벨(4개)
      maxPerks: 1, // 현재 레벨에서 장착 가능한 최대 Perk 수
      // 장비 슬롯
      equipment: {
        head: null,
        chest: null,
        legs: null,
        feet: null,
        hands: null,
        back: null, // 망토
        ring1: null,
        ring2: null,
        necklace: null // 펜던트
      },
      inventory: [
        { id: 1, name: "철제 검", type: "weapon", damage: 15 },
        { id: 2, name: "체력 물약", type: "consumable", heal: 30, count: 2 }
      ],
      gold: 50
    },
    currentRoom: {
      number: 0, // 0: 입구, 1-3: 방
      maxRooms: 3, // Level_Test_A는 총 3개의 방
      description: "당신은 테스트 던전의 입구에 서 있습니다. 앞으로 세 개의 방이 당신을 기다리고 있습니다.",
      type: "entrance",
      enemy: null,
      loot: null,
      explored: false,
      props: [], // 방 내 프롭들
      worldItems: [] // 바닥에 떨어진 아이템들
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

  // Auto-scroll to bottom of log
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState.gameLog]);

  // Generate AI action suggestions based on current state
  const generateActionSuggestions = async (state) => {
    setIsProcessing(true);
    try {
      const prompt = `당신은 Dark and Darker 스타일 던전 크롤러 게임의 AI입니다. 플레이어를 위한 정확히 3개의 행동 제안을 생성하세요.

현재 게임 상태:
- 플레이어 HP: ${state.player.hp}/${state.player.maxHp}
- 스태미나: ${state.player.stamina}/${state.player.maxStamina}
- 전투 중: ${state.inCombat ? '예' : '아니오'}
- 현재 방: ${state.currentRoom.description}
${state.currentRoom.enemy ? `- 적: ${state.currentRoom.enemy.name} (HP: ${state.currentRoom.enemy.hp}/${state.currentRoom.enemy.maxHp})` : ''}
- 방 탐색 완료: ${state.currentRoom.explored ? '예' : '아니오'}

상황에 맞는 다양한 3개의 행동 제안을 생성하세요. 각각은 플레이어가 말하거나 행동할 법한 짧고 몰입감 있는 한국어 문구(3-7단어)여야 합니다.

상황별 예시:
- 전투 중: "전력으로 공격한다", "방어 자세를 취한다", "체력 물약을 마신다"
- 탐험 중: "던전 깊숙이 나아간다", "방을 조심스럽게 수색한다", "휴식을 취하며 회복한다"

중요: 반드시 유효한 JSON으로만 응답하세요. 백틱이나 설명을 포함한 JSON 구조 외의 어떤 텍스트도 포함하지 마세요.

형식:
{
  "actions": ["행동1", "행동2", "행동3"]
}`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 500,
          messages: [{ role: "user", content: prompt }]
        })
      });

      const data = await response.json();
      let responseText = data.content[0].text.trim();
      
      // Remove markdown code blocks if present
      responseText = responseText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      
      const suggestions = JSON.parse(responseText);
      setSuggestedActions(suggestions.actions || []);
    } catch (error) {
      console.error("Error generating suggestions:", error);
      // Fallback suggestions
      if (state.inCombat) {
        setSuggestedActions(["적을 공격한다", "방어 자세를 취한다", "물약을 사용한다"]);
      } else {
        setSuggestedActions(["앞으로 나아간다", "방을 수색한다", "잠시 휴식한다"]);
      }
    }
    setIsProcessing(false);
  };

  // Initialize suggestions on mount and state changes
  useEffect(() => {
    generateActionSuggestions(gameState);
  }, [gameState.inCombat, gameState.currentRoom.number]);

  // Parse natural language input to game action
  const parseNaturalLanguage = async (text) => {
    setIsProcessing(true);
    try {
      const prompt = `당신은 Dark and Darker 스타일 던전 크롤러 게임의 행동 파서입니다. 플레이어의 자연어 입력을 구조화된 게임 액션으로 변환하세요.

플레이어 입력: "${text}"

현재 게임 상태:
- 전투 중: ${gameState.inCombat ? '예' : '아니오'}
${gameState.currentRoom.enemy ? `- 적 존재: ${gameState.currentRoom.enemy.name}` : ''}
- 방 탐색 완료: ${gameState.currentRoom.explored ? '예' : '아니오'}
- 플레이어 HP: ${gameState.player.hp}/${gameState.player.maxHp}
- 체력 물약 보유: ${gameState.player.inventory.find(i => i.type === 'consumable') ? '예' : '아니오'}
- 방의 프롭: ${gameState.currentRoom.props.map(p => p.name).join(', ') || '없음'}
- 바닥의 아이템: ${gameState.currentRoom.worldItems.map(i => i.name).join(', ') || '없음'}

사용 가능한 액션:
- ATTACK: 적 공격 (전투 중에만)
- DEFEND: 방어 자세 취하기 (전투 중에만)
- USE_ITEM: 인벤토리의 아이템 사용
- MOVE_FORWARD: 다음 방으로 이동 (전투 중이 아닐 때만)
- SEARCH: 현재 방에서 전리품 탐색 (전투 중이 아니고 탐색하지 않았을 때만)
- REST: 휴식하여 스태미나 회복 (전투 중이 아닐 때만)
- FLEE: 전투에서 도망치기
- INTERACT_PROP: 프롭과 상호작용 (궤짝 열기, 함정 해제 등)
- BREAK_PROP: 프롭 부수기
- PICKUP_ITEM: 바닥의 아이템 줍기
- INTERACT_PROP: 프롭과 상호작용 (궤짝 열기, 함정 해제 등)
- BREAK_PROP: 프롭 부수기 (부술 수 있는 프롭만)
- PICKUP: 바닥이나 열린 궤짝의 아이템 주워 인벤토리에 넣기

입력을 파싱하여 가장 적절한 액션을 반환하세요. 프롭 관련 액션의 경우 target에 프롭이나 아이템 이름을 포함하세요.

중요: 반드시 유효한 JSON으로만 응답하세요. 백틱을 포함한 JSON 구조 외의 어떤 텍스트도 포함하지 마세요.

형식:
{
  "action": "ACTION_TYPE",
  "target": "해당되는_경우_대상_이름",
  "reason": "해석에 대한 간단한 설명"
}`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 300,
          messages: [{ role: "user", content: prompt }]
        })
      });

      const data = await response.json();
      let responseText = data.content[0].text.trim();
      
      // Remove markdown code blocks if present
      responseText = responseText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      
      const actionData = JSON.parse(responseText);
      setIsProcessing(false);
      return actionData;
    } catch (error) {
      console.error("Error parsing input:", error);
      setIsProcessing(false);
      return { action: "INVALID", reason: "명령을 이해할 수 없습니다" };
    }
  };

  const addLog = (message, type = "normal") => {
    setGameState(prev => ({
      ...prev,
      gameLog: [...prev.gameLog, { message, type, timestamp: Date.now() }]
    }));
  };

  const checkLevelUp = (newState) => {
    const MAX_LEVEL = 20;
    
    while (newState.player.xp >= newState.player.xpToNextLevel && newState.player.level < MAX_LEVEL) {
      newState.player.xp -= newState.player.xpToNextLevel;
      newState.player.level++;
      newState.player.xpToNextLevel = Math.floor(newState.player.xpToNextLevel * 1.5);
      
      // 스탯 증가
      newState.player.maxHp += 10;
      newState.player.hp = newState.player.maxHp;
      newState.player.maxStamina += 10;
      newState.player.stamina = newState.player.maxStamina;
      newState.player.attack += 2;
      newState.player.defense += 1;
      
      addLog(`레벨 업! 이제 ${newState.player.level} 레벨입니다!`, "success");
      
      // Perk 슬롯 해금
      if (newState.player.level === 5) {
        newState.player.maxPerks = 2;
        addLog("Perk 슬롯이 2개로 증가했습니다!", "success");
      } else if (newState.player.level === 10) {
        newState.player.maxPerks = 3;
        addLog("Perk 슬롯이 3개로 증가했습니다!", "success");
      } else if (newState.player.level === 15) {
        newState.player.maxPerks = 4;
        addLog("Perk 슬롯이 4개로 증가했습니다!", "success");
      }
    }
    
    // 최대 레벨 도달 시
    if (newState.player.level === MAX_LEVEL) {
      newState.player.xp = 0;
      addLog("최대 레벨에 도달했습니다!", "success");
    }
  };

  const generateEnemy = (floor) => {
    // 적 데이터는 비어있음 - 사용자가 명시적으로 추가할 때까지
    const enemies = [];
    
    if (enemies.length === 0) {
      return null; // 적이 없으면 null 반환
    }
    
    const enemy = enemies[Math.floor(Math.random() * enemies.length)];
    // Scale with floor
    const scaledEnemy = {
      ...enemy,
      hp: Math.floor(enemy.hp * (1 + floor * 0.2)),
      maxHp: Math.floor(enemy.maxHp * (1 + floor * 0.2)),
      attack: Math.floor(enemy.attack * (1 + floor * 0.15)),
      gold: Math.floor(enemy.gold * (1 + floor * 0.1))
    };
    scaledEnemy.hp = scaledEnemy.maxHp;
    return scaledEnemy;
  };

  const generateLoot = () => {
    // 루팅 아이템은 비어있음 - 사용자가 명시적으로 추가할 때까지
    // 기본적으로 소량의 골드만 제공
    return { name: "금화", type: "gold", amount: Math.floor(Math.random() * 20) + 5, chance: 1.0 };
  };

  const generateProps = (roomNumber) => {
    // 프롭 데이터는 비어있음 - 사용자가 명시적으로 추가할 때까지
    const props = [];
    
    /*
    프롭 구조 예시:
    {
      id: unique_id,
      name: "프롭 이름",
      breakable: true/false,
      interactable: true/false,
      broken: false,
      interacted: false,
      inventory: [아이템들], // 프롭 내부 아이템
      type: "chest" | "trap" | "barrel" | etc
    }
    */
    
    return props;
  };

  const executeAction = async (actionType, actionData = null, userText = "") => {
    if (!gameState.isAlive) return;

    let newState = { ...gameState };

    switch (actionType) {
      case "ATTACK":
        if (!newState.inCombat || !newState.currentRoom.enemy) {
          addLog("공격할 대상이 없습니다.", "error");
          return;
        }

        // Player attacks
        const playerDamage = Math.max(1, newState.player.attack - newState.currentRoom.enemy.defense + Math.floor(Math.random() * 5) - 2);
        newState.currentRoom.enemy.hp -= playerDamage;
        addLog(`${newState.currentRoom.enemy.name}에게 ${playerDamage}의 피해를 입혔습니다!`, "combat");

        if (newState.currentRoom.enemy.hp <= 0) {
          // Enemy defeated
          addLog(`${newState.currentRoom.enemy.name}를 처치했습니다!`, "success");
          
          // XP와 골드 획득
          if (newState.currentRoom.enemy.xp) {
            newState.player.xp += newState.currentRoom.enemy.xp;
            addLog(`${newState.currentRoom.enemy.xp} 경험치를 획득했습니다.`, "success");
            checkLevelUp(newState);
          }
          
          newState.player.gold += newState.currentRoom.enemy.gold;
          addLog(`${newState.currentRoom.enemy.gold} 골드를 획득했습니다.`, "loot");
          
          newState.inCombat = false;
          newState.currentRoom.enemy = null;
        } else {
          // Enemy counterattacks
          const enemyDamage = Math.max(1, newState.currentRoom.enemy.attack - newState.player.defense + Math.floor(Math.random() * 4) - 2);
          newState.player.hp -= enemyDamage;
          addLog(`${newState.currentRoom.enemy.name}의 반격으로 ${enemyDamage}의 피해를 입었습니다!`, "damage");

          if (newState.player.hp <= 0) {
            newState.player.hp = 0;
            newState.isAlive = false;
            addLog("당신은 전사했습니다... 모험이 여기서 끝났습니다.", "death");
          }
        }
        break;

      case "DEFEND":
        if (!newState.inCombat) {
          addLog("전투 중이 아닙니다.", "error");
          return;
        }
        
        addLog("방패를 들어 공격에 대비합니다!", "action");
        const reducedDamage = Math.max(0, Math.floor((newState.currentRoom.enemy.attack - newState.player.defense * 1.5) * 0.5));
        newState.player.hp -= reducedDamage;
        addLog(`${newState.currentRoom.enemy.name}의 공격을 막아냈습니다! (${reducedDamage} 피해)`, "combat");
        
        if (newState.player.hp <= 0) {
          newState.player.hp = 0;
          newState.isAlive = false;
          addLog("당신은 전사했습니다... 모험이 여기서 끝났습니다.", "death");
        }
        break;

      case "USE_ITEM":
        const potion = newState.player.inventory.find(i => i.type === 'consumable' && i.count > 0);
        if (!potion) {
          addLog("사용할 물약이 없습니다!", "error");
          return;
        }

        const healAmount = Math.min(potion.heal, newState.player.maxHp - newState.player.hp);
        newState.player.hp += healAmount;
        potion.count--;
        
        if (potion.count === 0) {
          newState.player.inventory = newState.player.inventory.filter(i => i.id !== potion.id);
        }
        
        addLog(`${potion.name}을(를) 마셔 ${healAmount} HP를 회복했습니다!`, "heal");

        // Enemy gets a turn if in combat
        if (newState.inCombat && newState.currentRoom.enemy) {
          const enemyDamage = Math.max(1, newState.currentRoom.enemy.attack - newState.player.defense + Math.floor(Math.random() * 4) - 2);
          newState.player.hp -= enemyDamage;
          addLog(`${newState.currentRoom.enemy.name}이(가) ${enemyDamage}의 피해를 입혔습니다!`, "damage");
          
          if (newState.player.hp <= 0) {
            newState.player.hp = 0;
            newState.isAlive = false;
            addLog("당신은 전사했습니다... 모험이 여기서 끝났습니다.", "death");
          }
        }
        break;

      case "MOVE_FORWARD":
        if (newState.inCombat) {
          addLog("전투 중에는 떠날 수 없습니다! 싸우거나 도망치세요!", "error");
          return;
        }

        // Level_Test_A: 입구(0) -> 방1(1) -> 방2(2) -> 방3(3)
        if (newState.currentRoom.number >= newState.currentRoom.maxRooms) {
          addLog("마지막 방입니다. 더 이상 나아갈 곳이 없습니다.", "error");
          newState.levelComplete = true;
          addLog("Level_Test_A를 완료했습니다!", "success");
          return;
        }

        newState.currentRoom.number++;
        const roomNum = newState.currentRoom.number;
        
        // 프롭 생성
        newState.currentRoom.props = generateProps(roomNum);
        newState.currentRoom.worldItems = [];
        
        // 적 생성 시도
        const possibleEnemy = generateEnemy(1);
        const encounterRoll = Math.random();
        
        if (encounterRoll < 0.6 && possibleEnemy) {
          // Enemy encounter (적이 존재할 경우에만)
          newState.currentRoom.enemy = possibleEnemy;
          newState.inCombat = true;
          newState.currentRoom.description = `방 ${roomNum}: 고대 기둥이 있는 어두운 방입니다. ${newState.currentRoom.enemy.name}이(가) 길을 막고 있습니다!`;
          newState.currentRoom.explored = false;
          newState.currentRoom.loot = null;
          addLog(`방 ${roomNum}에 들어섭니다...`, "action");
          addLog(`${newState.currentRoom.enemy.name}이(가) 나타났습니다! 전투 준비!`, "combat");
        } else {
          // Safe room
          newState.currentRoom.description = `방 ${roomNum}: 조용한 방입니다. 바닥에 잔해와 오래된 뼈가 흩어져 있습니다.`;
          newState.currentRoom.explored = false;
          newState.currentRoom.enemy = null;
          newState.currentRoom.loot = generateLoot();
          newState.inCombat = false;
          addLog(`방 ${roomNum}에 들어섭니다. 공기가 고요합니다...`, "action");
        }
        
        // 프롭이 있으면 알림
        if (newState.currentRoom.props.length > 0) {
          addLog(`방 안에 ${newState.currentRoom.props.length}개의 오브젝트가 보입니다.`, "action");
        }
        break;

      case "SEARCH":
        if (newState.inCombat) {
          addLog("전투 중에는 탐색할 수 없습니다!", "error");
          return;
        }

        if (newState.currentRoom.explored) {
          addLog("이미 이 방을 철저히 탐색했습니다.", "error");
          return;
        }

        newState.currentRoom.explored = true;
        
        if (newState.currentRoom.loot) {
          const loot = newState.currentRoom.loot;
          
          if (loot.type === "gold") {
            newState.player.gold += loot.amount;
            addLog(`${loot.amount} 골드를 발견했습니다!`, "loot");
          } else if (loot.type === "consumable") {
            const existing = newState.player.inventory.find(i => i.name === loot.name);
            if (existing) {
              existing.count = (existing.count || 1) + 1;
            } else {
              newState.player.inventory.push({ ...loot, id: Date.now(), count: 1 });
            }
            addLog(`${loot.name}을(를) 발견했습니다!`, "loot");
          } else {
            newState.player.inventory.push({ ...loot, id: Date.now() });
            addLog(`${loot.name}을(를) 발견했습니다!`, "loot");
          }
          
          newState.currentRoom.loot = null;
        } else {
          addLog("방을 탐색했지만 가치있는 것을 찾지 못했습니다.", "action");
        }
        break;

      case "REST":
        if (newState.inCombat) {
          addLog("전투 중에는 휴식할 수 없습니다!", "error");
          return;
        }

        const staminaRecover = Math.min(30, newState.player.maxStamina - newState.player.stamina);
        const hpRecover = Math.min(15, newState.player.maxHp - newState.player.hp);
        
        newState.player.stamina += staminaRecover;
        newState.player.hp += hpRecover;
        
        addLog(`잠시 휴식을 취해 ${hpRecover} HP와 ${staminaRecover} 스태미나를 회복했습니다.`, "heal");
        break;

      case "FLEE":
        if (!newState.inCombat) {
          addLog("도망칠 대상이 없습니다!", "error");
          return;
        }

        const fleeChance = Math.random();
        if (fleeChance < 0.6) {
          addLog("성공적으로 전투에서 도망쳤습니다!", "success");
          newState.inCombat = false;
          newState.currentRoom.enemy = null;
          // Level_Test_A에서는 입구(0)보다 뒤로 갈 수 없음
          if (newState.currentRoom.number > 0) {
            newState.currentRoom.number--;
            if (newState.currentRoom.number === 0) {
              newState.currentRoom.description = "입구로 후퇴했습니다.";
            } else {
              newState.currentRoom.description = `방 ${newState.currentRoom.number}로 후퇴했습니다.`;
            }
          }
        } else {
          addLog("도망치는데 실패했습니다!", "error");
          const enemyDamage = Math.max(1, newState.currentRoom.enemy.attack - newState.player.defense + Math.floor(Math.random() * 4));
          newState.player.hp -= enemyDamage;
          addLog(`도망치는 동안 ${newState.currentRoom.enemy.name}의 공격을 받아 ${enemyDamage}의 피해를 입었습니다!`, "damage");
          
          if (newState.player.hp <= 0) {
            newState.player.hp = 0;
            newState.isAlive = false;
            addLog("당신은 전사했습니다... 모험이 여기서 끝났습니다.", "death");
          }
        }
        break;

      case "INTERACT_PROP":
        if (newState.inCombat) {
          addLog("전투 중에는 프롭과 상호작용할 수 없습니다!", "error");
          return;
        }

        // 상호작용 가능한 프롭 찾기
        const interactableProp = newState.currentRoom.props.find(p => p.interactable && !p.interacted);
        
        if (!interactableProp) {
          addLog("상호작용할 수 있는 프롭이 없습니다.", "error");
          return;
        }

        interactableProp.interacted = true;
        addLog(`${interactableProp.name}와(과) 상호작용합니다...`, "action");

        // 프롭 타입별 처리
        if (interactableProp.type === "chest") {
          // 궤짝: 내부 아이템 확인
          if (interactableProp.inventory && interactableProp.inventory.length > 0) {
            addLog(`${interactableProp.name}을(를) 열었습니다!`, "success");
            interactableProp.inventory.forEach(item => {
              addLog(`- ${item.name} 발견`, "loot");
            });
            addLog("아이템을 주울 수 있습니다.", "action");
          } else {
            addLog(`${interactableProp.name}은(는) 비어있습니다.`, "action");
          }
        } else if (interactableProp.type === "trap") {
          // 함정: 해제 시도
          const disarmChance = Math.random();
          if (disarmChance < 0.7) {
            addLog("함정을 성공적으로 해제했습니다!", "success");
            interactableProp.disarmed = true;
          } else {
            addLog("함정 해제에 실패했습니다!", "error");
            const trapDamage = interactableProp.damage || 10;
            newState.player.hp -= trapDamage;
            addLog(`함정이 발동되어 ${trapDamage}의 피해를 입었습니다!`, "damage");
            
            if (newState.player.hp <= 0) {
              newState.player.hp = 0;
              newState.isAlive = false;
              addLog("당신은 전사했습니다... 모험이 여기서 끝났습니다.", "death");
            }
          }
        }
        break;

      case "BREAK_PROP":
        if (newState.inCombat) {
          addLog("전투 중에는 프롭을 부술 수 없습니다!", "error");
          return;
        }

        // 부술 수 있는 프롭 찾기
        const breakableProp = newState.currentRoom.props.find(p => p.breakable && !p.broken);
        
        if (!breakableProp) {
          addLog("부술 수 있는 프롭이 없습니다.", "error");
          return;
        }

        breakableProp.broken = true;
        addLog(`${breakableProp.name}을(를) 부쉈습니다!`, "combat");

        // 프롭 내 인벤토리가 있으면 월드에 드롭
        if (breakableProp.inventory && breakableProp.inventory.length > 0) {
          breakableProp.inventory.forEach(item => {
            newState.currentRoom.worldItems.push(item);
            addLog(`${item.name}이(가) 바닥에 떨어졌습니다.`, "loot");
          });
          breakableProp.inventory = [];
        }
        break;

      case "PICKUP_ITEM":
        if (newState.inCombat) {
          addLog("전투 중에는 아이템을 주울 수 없습니다!", "error");
          return;
        }

        // 바닥의 아이템 확인
        if (newState.currentRoom.worldItems.length === 0) {
          // 열린 궤짝의 아이템도 확인
          const openChest = newState.currentRoom.props.find(p => p.type === "chest" && p.interacted && p.inventory?.length > 0);
          if (openChest) {
            const item = openChest.inventory[0];
            openChest.inventory.shift();
            
            // 인벤토리에 추가
            if (item.type === "consumable") {
              const existing = newState.player.inventory.find(i => i.name === item.name);
              if (existing) {
                existing.count = (existing.count || 1) + 1;
              } else {
                newState.player.inventory.push({ ...item, count: 1 });
              }
            } else {
              newState.player.inventory.push(item);
            }
            
            addLog(`${item.name}을(를) 주웠습니다.`, "loot");
          } else {
            addLog("주울 수 있는 아이템이 없습니다.", "error");
          }
          return;
        }

        // 월드 아이템 줍기
        const worldItem = newState.currentRoom.worldItems[0];
        newState.currentRoom.worldItems.shift();

        // 인벤토리에 추가
        if (worldItem.type === "consumable") {
          const existing = newState.player.inventory.find(i => i.name === worldItem.name);
          if (existing) {
            existing.count = (existing.count || 1) + 1;
          } else {
            newState.player.inventory.push({ ...worldItem, count: 1 });
          }
        } else if (worldItem.type === "gold") {
          newState.player.gold += worldItem.amount;
          addLog(`${worldItem.amount} 골드를 주웠습니다.`, "loot");
          break;
        } else {
          newState.player.inventory.push(worldItem);
        }
        
        addLog(`${worldItem.name}을(를) 주웠습니다.`, "loot");
        break;

      case "INTERACT_PROP":
        if (newState.inCombat) {
          addLog("전투 중에는 프롭과 상호작용할 수 없습니다!", "error");
          return;
        }

        // actionData.target에 프롭 이름이 있다고 가정
        const targetPropName = actionData?.target;
        const targetProp = newState.currentRoom.props.find(p => 
          p.name.toLowerCase().includes(targetPropName?.toLowerCase() || "")
        );

        if (!targetProp) {
          addLog("그런 오브젝트를 찾을 수 없습니다.", "error");
          return;
        }

        if (!targetProp.interactable) {
          addLog(`${targetProp.name}은(는) 상호작용할 수 없습니다.`, "error");
          return;
        }

        if (targetProp.interacted) {
          addLog(`${targetProp.name}은(는) 이미 상호작용했습니다.`, "error");
          return;
        }

        targetProp.interacted = true;

        // 프롭 타입별 상호작용
        if (targetProp.type === "chest") {
          if (targetProp.inventory && targetProp.inventory.length > 0) {
            addLog(`${targetProp.name}을(를) 열었습니다!`, "action");
            targetProp.inventory.forEach(item => {
              addLog(`  - ${item.name} x${item.count || 1}`, "loot");
            });
            addLog("아이템을 가져가려면 'pickup' 명령을 사용하세요.", "action");
          } else {
            addLog(`${targetProp.name}을(를) 열었지만 비어있습니다.`, "action");
          }
        } else if (targetProp.type === "trap") {
          addLog(`${targetProp.name}을(를) 해제했습니다!`, "success");
        } else {
          addLog(`${targetProp.name}과(와) 상호작용했습니다.`, "action");
        }
        break;

      case "BREAK_PROP":
        if (newState.inCombat) {
          addLog("전투 중에는 프롭을 부술 수 없습니다!", "error");
          return;
        }

        const breakTargetName = actionData?.target;
        const breakTarget = newState.currentRoom.props.find(p => 
          p.name.toLowerCase().includes(breakTargetName?.toLowerCase() || "")
        );

        if (!breakTarget) {
          addLog("그런 오브젝트를 찾을 수 없습니다.", "error");
          return;
        }

        if (!breakTarget.breakable) {
          addLog(`${breakTarget.name}은(는) 부술 수 없습니다.`, "error");
          return;
        }

        if (breakTarget.broken) {
          addLog(`${breakTarget.name}은(는) 이미 부서졌습니다.`, "error");
          return;
        }

        breakTarget.broken = true;
        addLog(`${breakTarget.name}을(를) 부쉈습니다!`, "action");

        // 프롭 내 아이템을 바닥에 드롭
        if (breakTarget.inventory && breakTarget.inventory.length > 0) {
          breakTarget.inventory.forEach(item => {
            newState.currentRoom.worldItems.push(item);
            addLog(`${item.name}이(가) 바닥에 떨어졌습니다!`, "loot");
          });
          breakTarget.inventory = [];
        }
        break;

      case "PICKUP":
        if (newState.inCombat) {
          addLog("전투 중에는 아이템을 주울 수 없습니다!", "error");
          return;
        }

        // 바닥의 아이템 또는 상호작용한 프롭의 아이템을 주움
        const pickupTargetName = actionData?.target;
        
        // 먼저 바닥 아이템 확인
        let itemToPickup = newState.currentRoom.worldItems.find(i => 
          i.name.toLowerCase().includes(pickupTargetName?.toLowerCase() || "")
        );

        let fromWorld = true;
        let sourceProp = null;

        // 바닥에 없으면 상호작용한 프롭에서 찾기
        if (!itemToPickup) {
          for (let prop of newState.currentRoom.props) {
            if (prop.interacted && prop.inventory && prop.inventory.length > 0) {
              itemToPickup = prop.inventory.find(i => 
                i.name.toLowerCase().includes(pickupTargetName?.toLowerCase() || "")
              );
              if (itemToPickup) {
                fromWorld = false;
                sourceProp = prop;
                break;
              }
            }
          }
        }

        if (!itemToPickup) {
          addLog("그런 아이템을 찾을 수 없습니다.", "error");
          return;
        }

        // 인벤토리에 추가
        if (itemToPickup.type === "gold") {
          newState.player.gold += itemToPickup.amount;
          addLog(`${itemToPickup.amount} 골드를 주웠습니다!`, "loot");
        } else if (itemToPickup.type === "consumable") {
          const existing = newState.player.inventory.find(i => i.name === itemToPickup.name);
          if (existing) {
            existing.count = (existing.count || 1) + (itemToPickup.count || 1);
          } else {
            newState.player.inventory.push({ ...itemToPickup, id: Date.now() });
          }
          addLog(`${itemToPickup.name}을(를) 주웠습니다!`, "loot");
        } else {
          newState.player.inventory.push({ ...itemToPickup, id: Date.now() });
          addLog(`${itemToPickup.name}을(를) 주웠습니다!`, "loot");
        }

        // 아이템 제거
        if (fromWorld) {
          newState.currentRoom.worldItems = newState.currentRoom.worldItems.filter(i => i !== itemToPickup);
        } else if (sourceProp) {
          sourceProp.inventory = sourceProp.inventory.filter(i => i !== itemToPickup);
        }
        break;

      case "INVALID":
      default:
        addLog("지금은 그것을 할 수 없습니다.", "error");
        return;
    }

    setGameState(newState);
    
    // Regenerate suggestions after action
    setTimeout(() => generateActionSuggestions(newState), 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;

    addLog(`> ${inputText}`, "player");
    const actionData = await parseNaturalLanguage(inputText);
    setInputText("");
    
    if (actionData.action !== "INVALID") {
      await executeAction(actionData.action, actionData, inputText);
    } else {
      addLog(actionData.reason || "그 명령을 이해할 수 없습니다.", "error");
    }
  };

  const handleSuggestionClick = async (suggestion) => {
    if (isProcessing) return;
    
    addLog(`> ${suggestion}`, "player");
    const actionData = await parseNaturalLanguage(suggestion);
    
    if (actionData.action !== "INVALID") {
      await executeAction(actionData.action, actionData, suggestion);
    } else {
      addLog(actionData.reason || "그 명령을 이해할 수 없습니다.", "error");
    }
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
        // 스킬 시스템
        activeSkills: [],
        maxActiveSkills: 2,
        perks: [],
        maxPerks: 1,
        // 장비 슬롯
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
        {/* Header */}
        <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 mb-4 shadow-2xl">
          <h1 className="text-3xl font-bold text-center text-amber-500 mb-2">어둠의 던전 탐험</h1>
          <p className="text-center text-gray-400 text-sm">심연 속 로그라이크 어드벤처</p>
        </div>

        {/* Player Stats */}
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

        {/* Character Sheet - Skills & Equipment */}
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          {/* Skills */}
          <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 shadow-lg">
            <h3 className="text-lg font-bold text-amber-400 mb-3">스킬</h3>
            
            {/* Active Skills */}
            <div className="mb-3">
              <div className="text-sm text-gray-400 mb-2">
                액티브 스킬 ({gameState.player.activeSkills.length}/{gameState.player.maxActiveSkills})
              </div>
              <div className="space-y-2">
                {gameState.player.activeSkills.length === 0 ? (
                  <div className="text-xs text-gray-500 italic">장착된 액티브 스킬이 없습니다</div>
                ) : (
                  gameState.player.activeSkills.map((skill, idx) => (
                    <div key={idx} className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded px-3 py-2 text-sm">
                      {skill.name}
                    </div>
                  ))
                )}
              </div>
            </div>
            
            {/* Perks */}
            <div>
              <div className="text-sm text-gray-400 mb-2">
                Perk ({gameState.player.perks.length}/{gameState.player.maxPerks})
              </div>
              <div className="space-y-2">
                {gameState.player.perks.length === 0 ? (
                  <div className="text-xs text-gray-500 italic">장착된 Perk가 없습니다</div>
                ) : (
                  gameState.player.perks.map((perk, idx) => (
                    <div key={idx} className="bg-purple-900 bg-opacity-30 border border-purple-700 rounded px-3 py-2 text-sm">
                      {perk.name}
                    </div>
                  ))
                )}
              </div>
              {gameState.player.level < 5 && (
                <div className="mt-2 text-xs text-gray-500">
                  * 5레벨에 Perk 슬롯 2개 해금
                </div>
              )}
              {gameState.player.level >= 5 && gameState.player.level < 10 && (
                <div className="mt-2 text-xs text-gray-500">
                  * 10레벨에 Perk 슬롯 3개 해금
                </div>
              )}
              {gameState.player.level >= 10 && gameState.player.level < 15 && (
                <div className="mt-2 text-xs text-gray-500">
                  * 15레벨에 Perk 슬롯 4개 해금
                </div>
              )}
            </div>
          </div>
          
          {/* Equipment */}
          <div className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 shadow-lg">
            <h3 className="text-lg font-bold text-amber-400 mb-3">장비</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">머리</div>
                <div className="text-gray-300">{gameState.player.equipment.head?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">몸통</div>
                <div className="text-gray-300">{gameState.player.equipment.chest?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">다리</div>
                <div className="text-gray-300">{gameState.player.equipment.legs?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">발</div>
                <div className="text-gray-300">{gameState.player.equipment.feet?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">손</div>
                <div className="text-gray-300">{gameState.player.equipment.hands?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">등(망토)</div>
                <div className="text-gray-300">{gameState.player.equipment.back?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">반지 1</div>
                <div className="text-gray-300">{gameState.player.equipment.ring1?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2">
                <div className="text-xs text-gray-500">반지 2</div>
                <div className="text-gray-300">{gameState.player.equipment.ring2?.name || '없음'}</div>
              </div>
              <div className="bg-gray-900 rounded px-3 py-2 col-span-2">
                <div className="text-xs text-gray-500">목걸이(펜던트)</div>
                <div className="text-gray-300">{gameState.player.equipment.necklace?.name || '없음'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Current Room & Enemy */}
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
          
          {/* Props in room */}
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
          
          {/* Items on ground */}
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

        {/* Game Log */}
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
                  log.type === 'death' ? 'text-red-600 font-bold' :
                  'text-gray-300'
                }`}
              >
                {log.message}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>

        {/* Death Screen */}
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

        {/* Level Complete Screen */}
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

        {/* AI Suggested Actions */}
        {gameState.isAlive && suggestedActions.length > 0 && (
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

        {/* Input Area */}
        {gameState.isAlive && (
          <form onSubmit={handleSubmit} className="bg-gray-800 border-2 border-gray-700 rounded-lg p-4 shadow-lg">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="무엇을 하시겠습니까? (예: '적을 공격한다', '전리품을 찾는다', '물약을 마신다')"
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
              팁: 자연스럽게 입력하거나 위의 AI 추천을 사용하세요. "공격", "탐색", "앞으로", "물약 마시기" 등의 명령을 시도해보세요.
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default DarkDungeonRoguelike;
