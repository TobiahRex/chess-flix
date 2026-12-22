import { Chessboard } from 'react-chessboard';

export default function StudyBoard({ compact = false, ...props }) {
  return (
    <div className={compact ? 'variation-board-frame' : 'board-frame'}>
      <Chessboard {...props}
        customLightSquareStyle={{ backgroundColor: '#e9ddc7' }}
        customDarkSquareStyle={{ backgroundColor: '#9a7457' }}
        customBoardStyle={{ borderRadius: compact ? '6px' : '8px', overflow: 'hidden' }}
      />
    </div>
  );
}
