// =========================================================
// GTO 範圍矩陣與勝率計算機 - 完整核心邏輯
// =========================================================
// =========================================================
// 新增：對手行為與範圍對照表 (可以自行擴充！)
// =========================================================
const rangeDatabase = {
    // 槍口位 (非常前面) 率先加注：範圍很緊 (約 15%)
    "UTG_Open": ["AA","KK","QQ","JJ","TT","99","88","77","AKs","AQs","AJs","ATs","KQs","KJs","KTs","QJs","JTs","T9s","AKo","AQo"],
    
    // 按鈕位 (最後面) 率先加注：範圍很寬 (偷盲注，約 40%+)
    "BTN_Open": ["AA","KK","QQ","JJ","TT","99","88","77","66","55","44","33","22","AKs","AQs","AJs","ATs","A9s","A8s","A7s","A6s","A5s","A4s","A3s","A2s","KQs","KJs","KTs","K9s","QJs","QTs","JTs","T9s","98s","87s","AKo","AQo","AJo","ATo","KQo","KJo","QJo"],
    
    // 任何人進行 3-Bet (強烈攻擊)：通常是強牌
    "Any_3Bet": ["AA","KK","QQ","JJ","TT","AKs","AQs","AJs","KQs","AKo","AQo"],
    
    // 任何人進行 4-Bet (拼命)：幾乎只有堅果牌
    "Any_4Bet": ["AA","KK","QQ","AKs","AKo"]
};
// ====== 1. 基礎變數與 13x13 矩陣 ======
const ranks = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
const gridContainer = document.getElementById('range-grid');
const comboText = document.getElementById('combo-text');
const clearBtn = document.getElementById('clear-btn');
const infoPanel = document.getElementById('info-panel');

let totalSelectedCombos = 0;
const TOTAL_COMBOS = 1326;

// 翻前勝率資料庫 (精簡版示範)
const equityData = {
    "AA": 85.2, "KK": 82.4, "QQ": 79.9, "AKs": 67.0, "AKo": 65.3, "72o": 34.6
};

function getComboCount(type) {
    if (type === 'pair') return 6;
    if (type === 'suited') return 4;
    if (type === 'offsuit') return 12;
    return 0;
}

function updateDashboard() {
    const percentage = ((totalSelectedCombos / TOTAL_COMBOS) * 100).toFixed(2);
    comboText.textContent = `已選組合: ${totalSelectedCombos} / ${TOTAL_COMBOS} (${percentage}%)`;
}

for (let i = 0; i < ranks.length; i++) {
    for (let j = 0; j < ranks.length; j++) {
        let hand = ''; let type = '';

        if (i === j) { hand = ranks[i] + ranks[j]; type = 'pair'; } 
        else if (i < j) { hand = ranks[i] + ranks[j] + 's'; type = 'suited'; } 
        else { hand = ranks[j] + ranks[i] + 'o'; type = 'offsuit'; }
        
        const cell = document.createElement('div');
        cell.textContent = hand;
        cell.classList.add('grid-cell', type);

        cell.addEventListener('click', () => {
            const isSelected = cell.classList.toggle('selected');
            const combos = getComboCount(type);
            if (isSelected) totalSelectedCombos += combos;
            else totalSelectedCombos -= combos;
            updateDashboard();
        });

        cell.addEventListener('mouseover', () => {
            const winRate = equityData[hand] ? `${equityData[hand]}%` : "尚無資料";
            infoPanel.innerHTML = `牌型：<strong>${hand}</strong> | 勝率：<span class="highlight-winrate">${winRate}</span>`;
        });

        cell.addEventListener('mouseleave', () => {
            infoPanel.innerHTML = "請將滑鼠移到矩陣上查看勝率";
        });

        gridContainer.appendChild(cell);
    }
}

clearBtn.addEventListener('click', () => {
    document.querySelectorAll('.grid-cell.selected').forEach(cell => cell.classList.remove('selected'));
    totalSelectedCombos = 0;
    updateDashboard();
    // =========================================================
// 新增：推測範圍按鈕邏輯
// =========================================================
const posSelect = document.getElementById('pos-select');
const actionSelect = document.getElementById('action-select');
const applyRangeBtn = document.getElementById('apply-range-btn');

const flopAction = document.getElementById('flop-action');
const turnAction = document.getElementById('turn-action');
const riverAction = document.getElementById('river-action');

applyRangeBtn.addEventListener('click', () => {
    // 1. 取得翻前基礎範圍
    const pos = document.getElementById('pos-select').value;
    const action = document.getElementById('action-select').value;
    let lookupKey = action === "3Bet" ? "Any_3Bet" : `${pos}_${action}`; 
    let currentRange = rangeDatabase[lookupKey];

    if (!currentRange) return alert("找不到翻前範圍！");

    // 2. 收集桌上目前的公牌
    let boardCards = [];
    for (let i = 2; i < 7; i++) {
        if (cardSlots[i] && cardSlots[i].dataset.cardValue) {
            boardCards.push(cardSlots[i].dataset.cardValue);
        }
    }

    // 3. 翻後動態過濾邏輯 (核心引擎)
    // 如果桌上有發牌，且對手有動作，我們就開始過濾
    if (boardCards.length >= 3 && flopAction.value === 'bet') {
        currentRange = currentRange.filter(handStr => {
            const testCards = makeTestCards(handStr);
            // 拿前三張公牌來測試
            const evalHand = Hand.solve(testCards.concat(boardCards.slice(0, 3)));
            // 如果下注，我們假設他至少有「一對(Pair)」或是更好的牌，剔除「高牌(High Card)」
            return evalHand.name !== "High Card"; 
        });
    }

    if (boardCards.length >= 4 && turnAction.value === 'bet') {
        currentRange = currentRange.filter(handStr => {
            const testCards = makeTestCards(handStr);
            const evalHand = Hand.solve(testCards.concat(boardCards.slice(0, 4)));
            // 轉牌繼續下注，牌力要求更高，我們假設他至少有「兩對(Two Pair)」以上
            const strongHands = ["Two Pair", "Three of a Kind", "Straight", "Flush", "Full House", "Four of a Kind", "Straight Flush"];
            return strongHands.includes(evalHand.name) || evalHand.name === "Pair"; // 這裡放寬一點，頂對也可能繼續打
        });
    }

    if (boardCards.length === 5 && riverAction.value === 'bet') {
        currentRange = currentRange.filter(handStr => {
            const testCards = makeTestCards(handStr);
            const evalHand = Hand.solve(testCards.concat(boardCards));
            // 河牌重注，幾乎只剩下強牌 (兩對以上)
            const strongHands = ["Two Pair", "Three of a Kind", "Straight", "Flush", "Full House", "Four of a Kind", "Straight Flush"];
            return strongHands.includes(evalHand.name);
        });
    }

    // 4. 清空矩陣並畫上過濾後的新範圍
    document.querySelectorAll('.grid-cell.selected').forEach(cell => cell.classList.remove('selected'));
    totalSelectedCombos = 0;

    document.querySelectorAll('.grid-cell').forEach(cell => {
        if (currentRange.includes(cell.textContent)) {
            cell.classList.add('selected');
            if (cell.classList.contains('pair')) totalSelectedCombos += 6;
            else if (cell.classList.contains('suited')) totalSelectedCombos += 4;
            else if (cell.classList.contains('offsuit')) totalSelectedCombos += 12;
        }
    });

    updateDashboard();
});
});


// ====== 2. 52 張牌庫與選牌邏輯 ======
const suits = ['s', 'h', 'd', 'c']; 
const suitSymbols = {'s': '♠', 'h': '♥', 'd': '♦', 'c': '♣'};
const deckRanks = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

const deckGrid = document.getElementById('deck-grid');
const deckModal = document.getElementById('deck-modal');
const closeModalBtn = document.getElementById('close-modal');
const cardSlots = document.querySelectorAll('.card-slot');

let activeSlotIndex = null;

for (let suit of suits) {
    for (let rank of deckRanks) {
        const btn = document.createElement('button');
        btn.classList.add('deck-card');
        
        if (suit === 'h' || suit === 'd') btn.classList.add('red-suit');
        else btn.classList.add('black-suit');
        
        btn.textContent = rank + suitSymbols[suit];
        btn.dataset.cardValue = rank + suit; 

        btn.addEventListener('click', () => {
            if (activeSlotIndex !== null) {
                const targetSlot = cardSlots[activeSlotIndex];
                targetSlot.textContent = btn.textContent;
                targetSlot.className = 'card-slot ' + (suit === 'h' || suit === 'd' ? 'red-suit' : 'black-suit');
                targetSlot.dataset.cardValue = btn.dataset.cardValue;
                deckModal.style.display = 'none';
                
                // 【關鍵】每次選完牌，觸發即時計算！
                updateRealTimeStats();
            }
        });
        deckGrid.appendChild(btn);
    }
}

// 點擊空位打開牌庫 (並檢查死牌)
cardSlots.forEach((slot, index) => {
    slot.addEventListener('click', () => {
        activeSlotIndex = index; 
        let usedCards = [];
        cardSlots.forEach((s, i) => {
            if (s.dataset.cardValue && i !== activeSlotIndex) usedCards.push(s.dataset.cardValue);
        });

        const allDeckButtons = document.querySelectorAll('.deck-card');
        allDeckButtons.forEach(btn => {
            if (usedCards.includes(btn.dataset.cardValue)) btn.disabled = true;
            else btn.disabled = false;
        });

        deckModal.style.display = 'block';
    });
});

closeModalBtn.addEventListener('click', () => {
    deckModal.style.display = 'none';
});


// ====== 3. 蒙地卡羅即時計算引擎 ======
function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function updateRealTimeStats() {
    let heroCards = [];
    let boardCards = [];
    
    // 收集底牌 (前兩格)
    if (cardSlots[0] && cardSlots[0].dataset.cardValue) heroCards.push(cardSlots[0].dataset.cardValue);
    if (cardSlots[1] && cardSlots[1].dataset.cardValue) heroCards.push(cardSlots[1].dataset.cardValue);
    
    // 收集公牌 (後五格)
    for (let i = 2; i < 7; i++) {
        if (cardSlots[i] && cardSlots[i].dataset.cardValue) boardCards.push(cardSlots[i].dataset.cardValue);
    }

    const handNameDisplay = document.getElementById('live-hand-name');
    const equityDisplay = document.getElementById('live-equity');
    const detailsDisplay = document.getElementById('live-details');

    // 判斷條件：一定要選滿兩張底牌才會算！
    if (heroCards.length < 2) {
        handNameDisplay.textContent = "請先選擇兩張底牌";
        handNameDisplay.style.color = "#a0aec0";
        equityDisplay.textContent = "--";
        detailsDisplay.textContent = "等待輸入...";
        return;
    }

    // 更新目前最大牌型
    try {
        const currentHand = Hand.solve(heroCards.concat(boardCards));
        handNameDisplay.textContent = `${currentHand.name} (${currentHand.descr})`;
        handNameDisplay.style.color = "#ecc94b"; 
    } catch (e) {
        console.error("牌型判斷錯誤", e);
        return;
    }

    // 啟動模擬計算
    equityDisplay.textContent = "計算中...";
    
    setTimeout(() => {
        try {
            const ITERATIONS = 1000;
            let wins = 0;
            let ties = 0;
            
            // 準備洗牌與發牌
            const fullDeck = [];
            suits.forEach(s => deckRanks.forEach(r => fullDeck.push(r + s)));
            const knownCards = heroCards.concat(boardCards);
            const remainingDeck = fullDeck.filter(c => !knownCards.includes(c));

            for (let i = 0; i < ITERATIONS; i++) {
                let simDeck = [...remainingDeck];
                shuffle(simDeck); 
                
                let villainCards = [simDeck.pop(), simDeck.pop()];
                
                let simBoard = [...boardCards];
                while (simBoard.length < 5) {
                    simBoard.push(simDeck.pop());
                }

                let heroFinalHand = Hand.solve(heroCards.concat(simBoard));
                let villainFinalHand = Hand.solve(villainCards.concat(simBoard));
                let winners = Hand.winners([heroFinalHand, villainFinalHand]);

                if (winners.length === 2) ties++; 
                else if (winners[0] === heroFinalHand) wins++; 
            }

            const winRate = ((wins / ITERATIONS) * 100).toFixed(1);
            const tieRate = ((ties / ITERATIONS) * 100).toFixed(1);
            
            equityDisplay.textContent = `${winRate}%`;
            detailsDisplay.textContent = `模擬次數: ${ITERATIONS} 次 | 勝利: ${winRate}% | 平手: ${tieRate}%`;
            
        } catch (error) {
            console.error("模擬引擎發生錯誤:", error);
            equityDisplay.textContent = "計算失敗";
        }
    }, 10);
}

// 輔助函數：將矩陣字串 (如 'AKs', '77', 'JTo') 轉換成測試用的具體卡牌
function makeTestCards(handStr) {
    let r1 = handStr[0];
    let r2 = handStr[1];
    if (handStr.length === 2) return [r1 + 's', r2 + 'c']; // 口袋對子 (給黑桃和梅花)
    if (handStr[2] === 's') return [r1 + 's', r2 + 's'];   // 同花 (都給黑桃)
    return [r1 + 's', r2 + 'h'];                           // 非同花 (給黑桃和紅心)
}