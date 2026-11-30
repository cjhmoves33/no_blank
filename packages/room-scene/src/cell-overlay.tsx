import {
  type Cell,
  CELL_SIZE,
  cellCenter,
  floorSize,
  isBlocked,
  type Room as BuiltRoom,
  type RoomLayout,
} from "@no-blank/room-rules";
import { useMemo } from "react";

export interface CellOverlayProps {
  readonly room: BuiltRoom;
}

const LIFT = 0.03;
const MARK = CELL_SIZE * 0.86;
// 가구 아래의 칸도 보이도록, 칸 겹쳐 보기는 깊이 검사 없이 맨 나중에 그립니다.
const ON_TOP = {
  depthTest: false,
  depthWrite: false,
  transparent: true,
} as const;

/** 작업대에서 바닥 위에 칸을 그리고, 막힌 칸과 시작 칸을 표시합니다. */
export function CellOverlay({ room }: CellOverlayProps) {
  const { width, depth, start } = room.layout;
  const lines = useMemo(() => cellLines(room.layout), [room.layout]);
  const blocked = useMemo(() => {
    const cells: Cell[] = [];

    for (let z = 0; z < depth; z++) {
      for (let x = 0; x < width; x++) {
        if (isBlocked(room, { x, z })) {
          cells.push({ x, z });
        }
      }
    }

    return cells;
  }, [room, width, depth]);

  return (
    <group renderOrder={10}>
      <lineSegments name="cell-lines" renderOrder={10}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[lines, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#2f9e44" opacity={0.7} {...ON_TOP} />
      </lineSegments>
      {blocked.map((cell) => (
        <CellMark
          key={`${cell.x},${cell.z}`}
          name="blocked-cell"
          cell={cell}
          color="#e8590c"
        />
      ))}
      <CellMark name="start-cell" cell={start} color="#1c7ed6" />
    </group>
  );
}

interface CellMarkProps {
  readonly name: string;
  readonly cell: Cell;
  readonly color: string;
}

function CellMark({ name, cell, color }: CellMarkProps) {
  const center = cellCenter(cell);

  return (
    <mesh
      name={name}
      position={[center.x, LIFT, center.z]}
      rotation-x={-Math.PI / 2}
      renderOrder={11}
    >
      <planeGeometry args={[MARK, MARK]} />
      <meshBasicMaterial color={color} opacity={0.45} {...ON_TOP} />
    </mesh>
  );
}

/** 바닥을 칸 간격으로 나누는 선분들의 양 끝점(x, y, z 를 이어 붙인 배열)입니다. */
function cellLines(layout: RoomLayout): Float32Array {
  const { width, depth } = layout;
  const points: number[] = [];
  const { width: right, depth: front } = floorSize(layout);

  for (let x = 0; x <= width; x++) {
    points.push(x * CELL_SIZE, LIFT, 0, x * CELL_SIZE, LIFT, front);
  }

  for (let z = 0; z <= depth; z++) {
    points.push(0, LIFT, z * CELL_SIZE, right, LIFT, z * CELL_SIZE);
  }

  return new Float32Array(points);
}
