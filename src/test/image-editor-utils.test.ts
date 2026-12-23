import { describe, expect, it } from "vitest"
import {
  calculatePresetBox,
  extensionForMime,
  outputTypeFor,
  resolveAspectRatio,
} from "@/components/image-editor"

describe("image-editor canvas-utils", () => {
  it("resolves output mime type and file extension", () => {
    const jpg = new File(["x"], "photo.jpg", { type: "image/jpeg" })
    const gif = new File(["x"], "anim.gif", { type: "image/gif" })

    expect(outputTypeFor(jpg, "auto")).toBe("image/jpeg")
    expect(outputTypeFor(gif, "auto")).toBe("image/png")
    expect(outputTypeFor(jpg, "image/webp")).toBe("image/webp")
    expect(extensionForMime("image/jpeg")).toBe(".jpg")
    expect(extensionForMime("image/webp")).toBe(".webp")
    expect(extensionForMime("image/png")).toBe(".png")
  })

  it("resolves preset and custom aspect ratios safely", () => {
    expect(resolveAspectRatio("free", { width: 3, height: 2 })).toBeNull()
    expect(resolveAspectRatio("1:1", { width: 3, height: 2 })).toBe(1)
    expect(resolveAspectRatio("4:3", { width: 3, height: 2 })).toBeCloseTo(4 / 3)
    expect(resolveAspectRatio("16:9", { width: 3, height: 2 })).toBeCloseTo(
      16 / 9
    )
    expect(resolveAspectRatio("custom", { width: 21, height: 9 })).toBeCloseTo(
      21 / 9
    )
    expect(resolveAspectRatio("custom", { width: 0, height: -2 })).toBe(1)
  })

  it("calculates centered preset crop boxes within bounds", () => {
    expect(calculatePresetBox("free", 1000, 500)).toEqual({
      x: 0,
      y: 0,
      w: 100,
      h: 100,
    })

    const square = calculatePresetBox("1:1", 1000, 500)
    expect(square.h).toBe(80)
    expect(square.w).toBe(40)
    expect(square.x).toBe(30)
    expect(square.y).toBe(10)

    const wide = calculatePresetBox("16:9", 500, 1000)
    expect(wide.w).toBe(80)
    expect(wide.h).toBeCloseTo(80 * (0.5 / (16 / 9)))
    expect(wide.x).toBe(10)
  })
})
