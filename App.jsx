import React, { useState, useCallback, useEffect } from 'react';
import { ReactTogether, useStateTogether, useConnectedUsers, useMyId, SessionManager } from 'react-together';

const ROWS = 6;
const COLS = 7;
const EMPTY = null;
const PLAYER_BLUE = 'blue';
const PLAYER_BERRY = 'berry';

const createEmptyBoard = () => 
  Array(ROWS).fill(null).map(() => Array(COLS).fill(EMPTY));

const playDropSound = () => {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
    oscillator.type = 'square';
    
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.4, audioContext.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.15);
  } catch (error) {
    console.log('Audio not supported');
  }
};

const playWinSound = () => {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [262, 330, 392, 523]; 
    
    notes.forEach((freq, index) => {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(freq, audioContext.currentTime);
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0, audioContext.currentTime + index * 0.1);
      gainNode.gain.linearRampToValueAtTime(0.2, audioContext.currentTime + index * 0.1 + 0.1);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + index * 0.1 + 0.8);
      
      oscillator.start(audioContext.currentTime + index * 0.1);
      oscillator.stop(audioContext.currentTime + index * 0.1 + 0.8);
    });
  } catch (error) {
    console.log('Audio not supported');
  }
};

const checkWin = (board, row, col, player) => {
  const directions = [
    [0, 1],   
    [1, 0],  
    [1, 1],   
    [1, -1],  
  ];

  for (const [dx, dy] of directions) {
    let count = 1;
    const winningCells = [[row, col]];
    
    for (let i = 1; i < 4; i++) {
      const newRow = row + dx * i;
      const newCol = col + dy * i;
      if (newRow >= 0 && newRow < ROWS && newCol >= 0 && newCol < COLS && 
          board[newRow][newCol] === player) {
        count++;
        winningCells.push([newRow, newCol]);
      } else {
        break;
      }
    }
    
    for (let i = 1; i < 4; i++) {
      const newRow = row - dx * i;
      const newCol = col - dy * i;
      if (newRow >= 0 && newRow < ROWS && newCol >= 0 && newCol < COLS && 
          board[newRow][newCol] === player) {
        count++;
        winningCells.unshift([newRow, newCol]);
      } else {
        break;
      }
    }
    
    if (count >= 4) return winningCells;
  }
  
  return null;
};

const isBoardFull = (board) => {
  return board[0].every(cell => cell !== EMPTY);
};

const generateRoomCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

function Connect4Game({ onLeaveRoom }) {
  const [gameBoard, setGameBoard] = useStateTogether('gameBoard', createEmptyBoard());
  const [currentPlayer, setCurrentPlayer] = useStateTogether('currentPlayer', PLAYER_BLUE);
  const [gameStatus, setGameStatus] = useStateTogether('gameStatus', 'playing');
  const [winner, setWinner] = useStateTogether('winner', null);
  const [winningCells, setWinningCells] = useStateTogether('winningCells', []);
  const [scores, setScores] = useStateTogether('scores', { blue: 0, berry: 0 });
  const [playerAssignments, setPlayerAssignments] = useStateTogether('playerAssignments', {});
  
  const connectedUsers = useConnectedUsers();
  const myId = useMyId();

  useEffect(() => {
    if (!playerAssignments[myId] && connectedUsers.length > 0) {
      const currentAssignments = { ...playerAssignments };
      const assignedPlayers = Object.values(currentAssignments);
      
      if (!assignedPlayers.includes(PLAYER_BLUE)) {
        currentAssignments[myId] = PLAYER_BLUE;
      } else if (!assignedPlayers.includes(PLAYER_BERRY)) {
        currentAssignments[myId] = PLAYER_BERRY;
      } else {
        currentAssignments[myId] = 'spectator';
      }
      
      setPlayerAssignments(currentAssignments);
    }
  }, [myId, connectedUsers, playerAssignments, setPlayerAssignments]);

  const getMyRole = () => {
    return playerAssignments[myId] || 'spectator';
  };

  const getMyRoleDisplay = () => {
    const role = getMyRole();
    if (role === PLAYER_BLUE) return 'Blue Player';
    if (role === PLAYER_BERRY) return 'Berry Player';
    return 'Spectator';
  };

  const canPlay = () => {
    if (gameStatus !== 'playing') return false;
    const myRole = getMyRole();
    return myRole === currentPlayer;
  };

  const dropPiece = useCallback((col) => {
    if (!canPlay()) return;

    let row = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (gameBoard[r][col] === EMPTY) {
        row = r;
        break;
      }
    }

    if (row === -1) return;

    const newBoard = gameBoard.map(row => [...row]);
    newBoard[row][col] = currentPlayer;
    setGameBoard(newBoard);

    playDropSound();

    const winCells = checkWin(newBoard, row, col, currentPlayer);
    if (winCells) {
      setGameStatus('won');
      setWinner(currentPlayer);
      setWinningCells(winCells);
      
      setScores(prev => ({
        ...prev,
        [currentPlayer]: prev[currentPlayer] + 1
      }));
      
      setTimeout(() => playWinSound(), 300);
    } else if (isBoardFull(newBoard)) {
      setGameStatus('draw');
    } else {
      setCurrentPlayer(currentPlayer === PLAYER_BLUE ? PLAYER_BERRY : PLAYER_BLUE);
    }

  }, [gameBoard, currentPlayer, gameStatus, canPlay, setGameBoard, setCurrentPlayer, setGameStatus, setWinner, setWinningCells, setScores]);

  const resetGame = useCallback(() => {
    setGameBoard(createEmptyBoard());
    setCurrentPlayer(PLAYER_BLUE);
    setGameStatus('playing');
    setWinner(null);
    setWinningCells([]);
  }, [setGameBoard, setCurrentPlayer, setGameStatus, setWinner, setWinningCells]);

  const resetScores = useCallback(() => {
    setScores({ blue: 0, berry: 0 });
  }, [setScores]);

  const getStatusMessage = () => {
    if (gameStatus === 'won') {
      return `${winner === PLAYER_BLUE ? 'Blue' : 'Berry'} Player Wins!`;
    } else if (gameStatus === 'draw') {
      return "It's a Draw!";
    } else {
      const myRole = getMyRole();
      if (myRole === currentPlayer) {
        return "Your Turn!";
      } else if (myRole === 'spectator') {
        return `${currentPlayer === PLAYER_BLUE ? 'Blue' : 'Berry'} Player's Turn`;
      } else {
        return `Waiting for ${currentPlayer === PLAYER_BLUE ? 'Blue' : 'Berry'} Player...`;
      }
    }
  };

  const isCellWinning = (rowIndex, colIndex) => {
    return winningCells.some(([r, c]) => r === rowIndex && c === colIndex);
  };

  return (
    <div className="game-container">
      <div className="game-header">
        <div className="header-main">
          <h1>4 in a Row</h1>
          
          {/* Compact Scoreboard */}
          <div className="scoreboard-compact">
            <div className="score-item">
              <div className="score-dot blue"></div>
              <span className="score-number">{scores.blue}</span>
            </div>
            <div className="score-vs">VS</div>
            <div className="score-item">
              <div className="score-dot berry"></div>
              <span className="score-number">{scores.berry}</span>
            </div>
            <button className="reset-scores-compact" onClick={resetScores} title="Reset Scores">
              ↻
            </button>
          </div>
        </div>

        <div className="game-info">
          <div className="status-message">
            {getStatusMessage()}
          </div>
          <div className="player-info">
            <span className="my-role">You are: {getMyRoleDisplay()}</span>
            <span className="connected-users">{connectedUsers.length} player(s) connected</span>
          </div>
        </div>
      </div>

      <div className="game-board-container">
        <div className="game-board">
          {gameBoard.map((row, rowIndex) => (
            <div key={rowIndex} className="board-row">
              {row.map((cell, colIndex) => (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className={`board-cell ${cell || 'empty'} ${isCellWinning(rowIndex, colIndex) ? 'winning' : ''}`}
                  onClick={() => dropPiece(colIndex)}
                  style={{
                    cursor: canPlay() ? 'pointer' : 'not-allowed',
                    opacity: canPlay() ? 1 : 0.7
                  }}
                >
                  {cell && (
                    <div className={`game-piece ${cell} ${isCellWinning(rowIndex, colIndex) ? 'winning-piece' : ''}`}>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="game-controls">
        <button 
          className="reset-button"
          onClick={resetGame}
        >
          New Game
        </button>
        <button 
          className="leave-button"
          onClick={onLeaveRoom}
        >
          Leave Room
        </button>
      </div>

      <SessionManager />
      
      <div className="game-footer">
        Made with 💜 by <a href="https://x.com/babayaga4487_" target="_blank" rel="noopener noreferrer">Babayaga</a>
      </div>
    </div>
  );
}

function Lobby({ onJoinRoom }) {
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');

  const createRoom = () => {
    const newRoomCode = generateRoomCode();
    onJoinRoom(newRoomCode, playerName || 'Player');
  };

  const joinRoom = () => {
    if (roomCode.trim()) {
      onJoinRoom(roomCode.toUpperCase(), playerName || 'Player');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      joinRoom();
    }
  };

  return (
    <div className="lobby-container">
      <div className="lobby-header">
        <h1>4 in a Row</h1>
        <p>Create a room or join an existing one to start playing!</p>
      </div>
<div style={{ position: 'fixed', minHeight: '100vh' }}>
  <a 
    href="https://4synq.xyz/filler/" 
      target="_blank"
  rel="noopener noreferrer"
    style={{
      position: 'fixed',
      top: '20px',
      right: '20px',
      backgroundColor: '#0E100F',
      color: 'white',
      padding: '10px 16px',
      borderRadius: '8px',
      textDecoration: 'none',
      fontWeight: 'bold',
      fontSize: '1rem',
      boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
      transition: 'background-color 0.3s ease',
      zIndex: 1000,
    }}
    onMouseEnter={e => e.currentTarget.style.backgroundColor = '#272e2bff'}
    onMouseLeave={e => e.currentTarget.style.backgroundColor = '#0E100F'}
  >
    Play Filler
  </a>
</div>
      <div className="lobby-content">
        <div className="create-room-section">
          <h2>Create New Room</h2>
          <div className="input-group">
            <input
              type="text"
              placeholder="Your name (optional)"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="name-input"
            />
            <button onClick={createRoom} className="create-button">
              Create Room
            </button>
          </div>
        </div>

        <div className="divider">
          <span>OR</span>
        </div>

        <div className="join-room-section">
          <h2>Join Existing Room</h2>
          <div className="input-group">
            <input
              type="text"
              placeholder="Enter room code"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              onKeyPress={handleKeyPress}
              className="room-code-input"
            />
            <button 
              onClick={joinRoom} 
              className="join-button"
              disabled={!roomCode.trim()}
            >
              Join Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [currentRoom, setCurrentRoom] = useState(null);
  const [playerName, setPlayerName] = useState('');

  const handleJoinRoom = (roomCode, name) => {
    setCurrentRoom(roomCode);
    setPlayerName(name);
  };

  const handleLeaveRoom = () => {
    setCurrentRoom(null);
    setPlayerName('');
  };

  if (!currentRoom) {
    return (
      <>
        <style>{`
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }

          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #836EF9;
            color: #FBFAF9;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .lobby-container {
            width: 100%;
            max-width: 500px;
            padding: 40px;
            text-align: center;
          }

          .lobby-header h1 {
            font-size: 3rem;
            font-weight: bold;
            color: #FBFAF9;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
            margin-bottom: 10px;
          }

          .lobby-header p {
            font-size: 1.1rem;
            opacity: 0.9;
            margin-bottom: 40px;
          }

          .lobby-content {
            background: rgba(251, 250, 249, 0.1);
            border-radius: 20px;
            padding: 30px;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(251, 250, 249, 0.2);
          }

          .create-room-section, .join-room-section {
            margin-bottom: 30px;
          }

          .create-room-section:last-child, .join-room-section:last-child {
            margin-bottom: 0;
          }

          h2 {
            font-size: 1.3rem;
            margin-bottom: 20px;
            color: #FBFAF9;
          }

          .input-group {
            display: flex;
            flex-direction: column;
            gap: 12px;
          }

          .name-input, .room-code-input {
            padding: 15px;
            border: 2px solid rgba(251, 250, 249, 0.3);
            border-radius: 12px;
            background: rgba(251, 250, 249, 0.1);
            color: #FBFAF9;
            font-size: 1rem;
            transition: all 0.2s ease;
          }

          .name-input:focus, .room-code-input:focus {
            outline: none;
            border-color: #FBFAF9;
            background: rgba(251, 250, 249, 0.15);
          }

          .name-input::placeholder, .room-code-input::placeholder {
            color: rgba(251, 250, 249, 0.6);
          }

          .create-button, .join-button {
            padding: 15px 30px;
            border: none;
            border-radius: 12px;
            font-size: 1.1rem;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s ease;
          }

          .create-button {
            background: #0E100F;
            color: #FBFAF9;
          }

          .create-button:hover {
            background: #1a1c1b;
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(14, 16, 15, 0.4);
          }

          .join-button {
            background: #A0055D;
            color: #FBFAF9;
          }

          .join-button:hover:not(:disabled) {
            background: #8a0451;
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(160, 5, 93, 0.4);
          }

          .join-button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
          }

          .divider {
            margin: 30px 0;
            position: relative;
            text-align: center;
          }

          .divider::before {
            content: '';
            position: absolute;
            top: 50%;
            left: 0;
            right: 0;
            height: 1px;
            background: rgba(251, 250, 249, 0.3);
          }

          .divider span {
            background: #836EF9;
            padding: 0 20px;
            color: rgba(251, 250, 249, 0.7);
            font-weight: 600;
          }

          @media (max-width: 768px) {
            .lobby-container {
              padding: 20px;
            }

            .lobby-header h1 {
              font-size: 2.5rem;
            }

            .lobby-content {
              padding: 20px;
            }
          }
        `}</style>
        <Lobby onJoinRoom={handleJoinRoom} />
      </>
    );
  }

  return (
    <ReactTogether
      sessionParams={{
        apiKey: "2i4fuBK4GNLqtVfz5z4VTfQhAKCQBWiMgMEsvTsQ2L",
        appId: "com.babayaga.connect4",
        name: `connect4-${currentRoom}`,
        password: "game123"
      }}
      userInfo={{
        nickname: playerName
      }}
    >
      <style>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #836EF9;
          color: #FBFAF9;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .app {
          width: 100%;
          max-width: 700px;
          padding: 20px;
        }

        .game-container {
          text-align: center;
          position: relative;
        }

        .room-info {
          background: rgba(251, 250, 249, 0.15);
          padding: 10px 20px;
          border-radius: 12px;
          margin-bottom: 20px;
          font-size: 0.9rem;
          opacity: 0.9;
        }

        .game-header {
          margin-bottom: 30px;
        }

        .game-header h1 {
          font-size: 3rem;
          font-weight: bold;
          color: #FBFAF9;
          text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
        }

        .header-main {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .scoreboard-compact {
          display: flex;
          align-items: center;
          gap: 12px;
          background: rgba(251, 250, 249, 0.15);
          padding: 10px 16px;
          border-radius: 25px;
          backdrop-filter: blur(10px);
          border: 1px solid rgba(251, 250, 249, 0.2);
          font-size: 0.9rem;
        }

        .score-item {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .score-dot {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid #FBFAF9;
        }

        .score-dot.blue {
          background: #200052;
        }

        .score-dot.berry {
          background: #A0055D;
        }

        .score-number {
          font-weight: bold;
          color: #FBFAF9;
          min-width: 20px;
          text-align: center;
        }

        .score-vs {
          font-weight: bold;
          color: #FBFAF9;
          opacity: 0.7;
          font-size: 0.8rem;
        }

        .reset-scores-compact {
          background: transparent;
          color: #FBFAF9;
          border: 1px solid rgba(251, 250, 249, 0.3);
          width: 24px;
          height: 24px;
          font-size: 0.8rem;
          border-radius: 50%;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0.7;
        }

        .reset-scores-compact:hover {
          opacity: 1;
          background: rgba(251, 250, 249, 0.1);
          transform: scale(1.1);
        }

        .game-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: rgba(251, 250, 249, 0.1);
          padding: 15px 20px;
          border-radius: 15px;
          backdrop-filter: blur(10px);
        }

        .status-message {
          font-size: 1.2rem;
          font-weight: 600;
          color: #FBFAF9;
        }

        .connected-users {
          font-size: 0.9rem;
          color: #FBFAF9;
          opacity: 0.8;
        }

        .player-info {
          display: flex;
          flex-direction: column;
          gap: 5px;
          align-items: flex-end;
        }

        .my-role {
          font-size: 0.8rem;
          font-weight: 600;
          color: #FBFAF9;
        }

        .game-board-container {
          display: flex;
          justify-content: center;
          margin-bottom: 30px;
        }

        .game-board {
          background: rgba(251, 250, 249, 0.95);
          border-radius: 20px;
          padding: 20px;
          display: inline-block;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
          position: relative;
        }

        .board-row {
          display: flex;
          gap: 8px;
          margin-bottom: 8px;
        }

        .board-row:last-child {
          margin-bottom: 0;
        }

        .board-cell {
          width: 60px;
          height: 60px;
          background: #200052;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
          position: relative;
          overflow: hidden;
        }

        .board-cell:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 15px rgba(32, 0, 82, 0.3);
        }

        .board-cell.empty {
          background: #E8E6F0;
        }

        .board-cell.winning {
          animation: winningGlow 1s ease-in-out infinite alternate;
          transform: scale(1.1);
        }

        @keyframes winningGlow {
          from {
            box-shadow: 0 0 20px #FFD700;
          }
          to {
            box-shadow: 0 0 30px #FFD700, 0 0 40px #FFD700;
          }
        }

        .game-piece {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          animation: dropIn 0.3s ease-out;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
          transition: all 0.3s ease;
        }

        .game-piece.blue {
          background: #200052;
          border: 3px solid #FBFAF9;
        }

        .game-piece.berry {
          background: #A0055D;
          border: 3px solid #FBFAF9;
        }

        .game-piece.winning-piece {
          animation: winningPulse 0.8s ease-in-out infinite alternate;
        }

        @keyframes dropIn {
          from {
            transform: translateY(-100px) scale(0.5);
            opacity: 0;
          }
          to {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }

        @keyframes winningPulse {
          from {
            transform: scale(1);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
          }
          to {
            transform: scale(1.1);
            box-shadow: 0 0 20px #FFD700, 0 2px 8px rgba(0, 0, 0, 0.2);
          }
        }

        .game-controls {
          margin-bottom: 30px;
          display: flex;
          gap: 15px;
          justify-content: center;
          align-items: center;
        }

        .reset-button, .leave-button {
          border: none;
          padding: 15px 30px;
          font-size: 1.1rem;
          font-weight: 600;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 4px 15px rgba(14, 16, 15, 0.3);
        }

        .reset-button {
          background: #0E100F;
          color: #FBFAF9;
        }

        .reset-button:hover {
          background: #1a1c1b;
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(14, 16, 15, 0.4);
        }

        .leave-button {
          background: #A0055D;
          color: #FBFAF9;
        }

        .leave-button:hover {
          background: #8a0451;
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(160, 5, 93, 0.4);
        }

        .reset-button:active, .leave-button:active {
          transform: translateY(0);
        }

        .game-footer {
          text-align: center;
          font-size: 0.9rem;
          color: #FBFAF9;
          opacity: 0.8;
          margin-top: 20px;
        }

        .game-footer a {
          color: #FBFAF9;
          text-decoration: none;
          font-weight: 600;
          transition: opacity 0.2s ease;
        }

        .game-footer a:hover {
          opacity: 1;
          text-decoration: underline;
        }

        @media (max-width: 768px) {
          .app {
            padding: 10px;
          }

          .game-header h1 {
            font-size: 2rem;
          }

          .header-main {
            flex-direction: column;
            gap: 15px;
            align-items: center;
          }

          .scoreboard-compact {
            font-size: 0.8rem;
            padding: 8px 12px;
          }

          .game-info {
            flex-direction: column;
            gap: 10px;
            text-align: center;
          }

          .board-cell,
          .game-piece {
            width: 45px;
            height: 45px;
          }

          .game-piece {
            width: 38px;
            height: 38px;
          }

          .game-board {
            padding: 15px;
          }

          .game-controls {
            flex-direction: column;
            gap: 10px;
          }

          .reset-button, .leave-button {
            padding: 12px 25px;
            font-size: 1rem;
          }
        }

        @media (max-width: 480px) {
          .board-cell,
          .game-piece {
            width: 35px;
            height: 35px;
          }

          .game-piece {
            width: 28px;
            height: 28px;
          }

          .game-board {
            padding: 10px;
          }

          .board-row {
            gap: 6px;
            margin-bottom: 6px;
          }
        }
      `}</style>
      <div className="app">
        <div className="game-container">
          <div className="room-info">
            Room Code: <strong>{currentRoom}</strong> • Share this code with friends to invite them!
          </div>
          
          <Connect4Game onLeaveRoom={handleLeaveRoom} />
        </div>
      </div>
    </ReactTogether>
  );
}

export default App;