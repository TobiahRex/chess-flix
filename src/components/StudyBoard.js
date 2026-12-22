import { memo } from 'react';
import { Chessboard } from 'react-chessboard';
import blackKing from './black-king.svg';

// The library's inline king repeats the same SVG IDs when multiple boards are visible.
const customPieces = {
  bK: ({ squareWidth }) => <img src={blackKing} alt="" draggable={false}
    width={squareWidth} height={squareWidth} style={{ display: 'block' }} />,
};

export default memo(function StudyBoard(props) {
  return (
    <div className="board-frame">
      <Chessboard {...props} customPieces={customPieces}
        customLightSquareStyle={{ backgroundColor: '#e9ddc7' }}
        customDarkSquareStyle={{ backgroundColor: '#9a7457' }}
        customBoardStyle={{ borderRadius: '5px', overflow: 'hidden' }}
      />
    </div>
  );
});
