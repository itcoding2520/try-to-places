export const placeStatuses = {
  want_to_try: "Muốn thử",
  visited: "Đã đi",
  want_to_return: "Muốn quay lại",
} as const;
export type PlaceStatus = keyof typeof placeStatuses;
export const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
