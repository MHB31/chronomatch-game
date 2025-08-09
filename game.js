document.addEventListener('DOMContentLoaded', () => {

    // --- GAME CONFIGURATION ---
    const GRID_SIZE = 8;
    const TILE_SIZE = 60;
    const TILE_TYPES = ['Nebula', 'YoungStar', 'RedGiant', 'Supernova'];
    const POINTS_PER_MATCH = 10;
    const ENERGY_COST_PER_MOVE = 5;
    const ENERGY_FROM_AD = 50; // Reward for "watching an ad"

    const levels = [
        { level: 1, goal: { type: 'score', value: 1000 }, energy: 100 },
        { level: 2, goal: { type: 'clear', tileType: 'RedGiant', value: 10 }, energy: 90 },
        { level: 3, goal: { type: 'score', value: 2500 }, energy: 80 }
    ];

    // --- GAME STATE ---
    const gameState = {
        grid: [],
        temporalEnergy: 100,
        score: 0,
        isProcessing: false,
        currentLevelIndex: 0,
        tilesClearedThisLevel: {},
    };

    // --- DOM ELEMENTS ---
    const startScreen = document.getElementById('start-screen');
    const startButton = document.getElementById('start-button');
    const gameContainer = document.getElementById('game-container');
    const retryButton = document.getElementById('retry-button');
    const energyButton = document.getElementById('energy-button');
    const gameBoardElement = document.getElementById('game-board');
    const scoreElement = document.getElementById('score');
    const energyElement = document.getElementById('energy');
    const levelElement = document.getElementById('level');
    const goalElement = document.getElementById('goal');

    // --- SOUND ELEMENTS ---
    const soundClick = document.getElementById('sound-click');
    const soundMatch = document.getElementById('sound-match');

    // --- FUNCTIONS ---

    function updateUI() {
        scoreElement.innerText = gameState.score;
        energyElement.innerText = gameState.temporalEnergy;
        levelElement.innerText = levels[gameState.currentLevelIndex].level;

        const currentGoal = levels[gameState.currentLevelIndex].goal;
        if (currentGoal.type === 'score') {
            goalElement.innerText = `Score ${currentGoal.value}`;
        } else if (currentGoal.type === 'clear') {
            const clearedAmount = gameState.tilesClearedThisLevel[currentGoal.tileType] || 0;
            goalElement.innerText = `Clear ${clearedAmount}/${currentGoal.value} ${currentGoal.tileType}s`;
        }
    }

    function playSound(sound) {
        sound.currentTime = 0;
        sound.play();
    }

    function createGrid() {
        gameState.grid = [];
        for (let y = 0; y < GRID_SIZE; y++) {
            const row = [];
            for (let x = 0; x < GRID_SIZE; x++) {
                const randomTypeIndex = Math.floor(Math.random() * TILE_TYPES.length);
                const tile = {
                    type: TILE_TYPES[randomTypeIndex],
                    stage: randomTypeIndex,
                    x: x,
                    y: y,
                    element: null
                };
                row.push(tile);
            }
            gameState.grid.push(row);
        }
        if (checkForMatches().size > 0) {
            createGrid();
        }
    }

    function drawBoard() {
        gameBoardElement.innerHTML = '';
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE; x++) {
                if (gameState.grid[y][x]) {
                    const tileData = gameState.grid[y][x];
                    const tileElement = createTileElement(tileData);
                    tileData.element = tileElement;
                    gameBoardElement.appendChild(tileElement);
                }
            }
        }
    }
    
    function createTileElement(tileData, startY = tileData.y) {
        const tileElement = document.createElement('div');
        tileElement.classList.add('tile', tileData.type.toLowerCase());
        tileElement.style.left = `${tileData.x * TILE_SIZE}px`;
        tileElement.style.top = `${startY * TILE_SIZE}px`;
        tileData.element = tileElement;
        return tileElement;
    }
    
    function loadLevel(isRetry = false) {
        if (!isRetry && gameState.currentLevelIndex >= levels.length) {
            alert("Congratulations! You've completed all available levels!");
            return;
        }
        const levelData = levels[gameState.currentLevelIndex];
        gameState.score = 0;
        gameState.temporalEnergy = levelData.energy;
        gameState.tilesClearedThisLevel = {};
        createGrid();
        drawBoard();
        updateUI();
    }

    async function handleTileClick(event) {
        if (gameState.isProcessing) return;
        if (gameState.temporalEnergy < ENERGY_COST_PER_MOVE) {
            console.log("Not enough Temporal Energy!");
            return;
        }
        const rect = gameBoardElement.getBoundingClientRect();
        const x = Math.floor((event.clientX - rect.left) / TILE_SIZE);
        const y = Math.floor((event.clientY - rect.top) / TILE_SIZE);
        const tile = gameState.grid[y][x];
        if (!tile) return;
        playSound(soundClick);
        gameState.temporalEnergy -= ENERGY_COST_PER_MOVE;
        tile.stage = (tile.stage + 1) % TILE_TYPES.length;
        tile.type = TILE_TYPES[tile.stage];
        tile.element.className = `tile ${tile.type.toLowerCase()}`;
        updateUI();
        await processMatches();
    }
    
    async function processMatches() {
        gameState.isProcessing = true;
        let matches = checkForMatches();
        while (matches.size > 0) {
            playSound(soundMatch);
            gameState.score += matches.size * POINTS_PER_MATCH;
            updateUI(); 
            await clearMatches(matches);
            await sleep(100);
            await dropTiles();
            await refillBoard();
            matches = checkForMatches();
        }
        checkWinCondition();
        gameState.isProcessing = false;
    }

    function checkForMatches() {
        const matchedTiles = new Set();
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE - 2; x++) {
                let t1 = gameState.grid[y][x], t2 = gameState.grid[y][x+1], t3 = gameState.grid[y][x+2];
                if (t1 && t2 && t3 && t1.type === t2.type && t2.type === t3.type) {
                    matchedTiles.add(t1).add(t2).add(t3);
                }
            }
        }
        for (let x = 0; x < GRID_SIZE; x++) {
            for (let y = 0; y < GRID_SIZE - 2; y++) {
                let t1 = gameState.grid[y][x], t2 = gameState.grid[y+1][x], t3 = gameState.grid[y+2][x];
                if (t1 && t2 && t3 && t1.type === t2.type && t2.type === t3.type) {
                    matchedTiles.add(t1).add(t2).add(t3);
                }
            }
        }
        return matchedTiles;
    }
    
    async function clearMatches(matches) {
        matches.forEach(tile => {
            const type = tile.type;
            if (!gameState.tilesClearedThisLevel[type]) {
                gameState.tilesClearedThisLevel[type] = 0;
            }
            gameState.tilesClearedThisLevel[type]++;
            tile.element.classList.add('cleared');
            gameState.grid[tile.y][tile.x] = null;
        });
        await sleep(300);
        matches.forEach(tile => {
            tile.element.remove();
        });
    }

    async function dropTiles() {
        for (let x = 0; x < GRID_SIZE; x++) {
            let emptyRow = GRID_SIZE - 1;
            for (let y = GRID_SIZE - 1; y >= 0; y--) {
                if (gameState.grid[y][x]) {
                    if (emptyRow !== y) {
                        const tile = gameState.grid[y][x];
                        gameState.grid[emptyRow][x] = tile;
                        gameState.grid[emptyRow][x].y = emptyRow;
                        gameState.grid[y][x] = null;
                        tile.element.style.top = `${emptyRow * TILE_SIZE}px`;
                    }
                    emptyRow--;
                }
            }
        }
        await sleep(400);
    }
    
    async function refillBoard() {
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE; x++) {
                if (gameState.grid[y][x] === null) {
                    const randomTypeIndex = Math.floor(Math.random() * TILE_TYPES.length);
                    const tileData = {
                        type: TILE_TYPES[randomTypeIndex],
                        stage: randomTypeIndex, x, y, element: null
                    };
                    gameState.grid[y][x] = tileData;
                    const tileElement = createTileElement(tileData, -1);
                    gameBoardElement.appendChild(tileElement);
                    await sleep(50);
                    tileElement.style.top = `${y * TILE_SIZE}px`;
                }
            }
        }
        await sleep(400);
    }
    
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function checkWinCondition() {
        const levelData = levels[gameState.currentLevelIndex];
        const goal = levelData.goal;
        let isWon = false;
        if (goal.type === 'score') {
            if (gameState.score >= goal.value) isWon = true;
        } else if (goal.type === 'clear') {
            const clearedAmount = gameState.tilesClearedThisLevel[goal.tileType] || 0;
            if (clearedAmount >= goal.value) isWon = true;
        }

        if (isWon) {
            alert(`Level ${levelData.level} Complete!`);
            gameState.currentLevelIndex++;
            loadLevel();
        }
    }

    function startGame() {
        startScreen.classList.add('hidden');
        gameContainer.classList.remove('hidden');
        loadLevel();
    }

    function retryLevel() {
        if(gameState.isProcessing) return;
        console.log("Retrying level...");
        loadLevel(true);
    }

    function getMoreEnergy() {
        if (gameState.isProcessing) return;
        alert("Imagine you just watched an ad!\n\n+50 Temporal Energy has been awarded.");
        gameState.temporalEnergy += ENERGY_FROM_AD;
        updateUI();
    }

    // --- INITIALIZE GAME ---
    console.log("Initializing Chronomatch...");
    startButton.addEventListener('click', startGame);
    retryButton.addEventListener('click', retryLevel);
    energyButton.addEventListener('click', getMoreEnergy);
    gameBoardElement.addEventListener('click', handleTileClick);
    console.log("Game is ready to play once start is clicked!");
});
