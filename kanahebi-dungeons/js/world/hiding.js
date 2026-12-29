// 隠れ場所の判定とステルス状態管理

export function findActiveHidingSpot(px, pz, hidingSpots) {
  if (!hidingSpots || hidingSpots.length === 0) return null;
  for (const spot of hidingSpots) {
    if (Math.hypot(px - spot.x, pz - spot.z) <= spot.radius) {
      return spot;
    }
  }
  return null;
}

export function isPlayerStealthHidden(game) {
  if (game.state.isMoltStealth) return true;
  if (game.state.inHidingSpot && game.timers.hiddenBreak <= 0) return true;
  return false;
}
