import type { AspectRatio, GenerationNode } from '../../types/studio';

export const VALID_ASPECT_RATIOS: AspectRatio[] = ['1:1', '4:5', '16:9', '9:16', '4:3', '3:4'];

const ASPECT_NUMERIC: Record<AspectRatio, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:4': 3 / 4,
  '4:3': 4 / 3,
  '9:16': 9 / 16,
  '16:9': 16 / 9,
};

/** Infers the closest supported aspect ratio from a node's dimensions or stored ratio. */
export function inferClosestAspectRatio(node: GenerationNode): AspectRatio {
  if (node.operation !== 'upload') {
    if (VALID_ASPECT_RATIOS.includes(node.aspect_ratio as AspectRatio)) {
      return node.aspect_ratio as AspectRatio;
    }
    if (VALID_ASPECT_RATIOS.includes(node.effective_aspect_ratio as AspectRatio)) {
      return node.effective_aspect_ratio as AspectRatio;
    }
  }
  if (node.width && node.height && node.height > 0) {
    const target = node.width / node.height;
    let best: AspectRatio = '1:1';
    let bestDiff = Infinity;
    for (const ratio of VALID_ASPECT_RATIOS) {
      const diff = Math.abs(ASPECT_NUMERIC[ratio] - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = ratio;
      }
    }
    return best;
  }
  if (VALID_ASPECT_RATIOS.includes(node.aspect_ratio as AspectRatio)) {
    return node.aspect_ratio as AspectRatio;
  }
  return '4:5';
}
