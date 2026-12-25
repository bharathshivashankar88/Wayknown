"""Cuts the landmarks out of the owner's paintings, to stand on the globe: public/art/<iso>/landmark.webp.
  python3 art/build_landmarks.py folder-with-the-Fuji-stamp.png"""
import os, sys
import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
art = lambda p: os.path.join(ROOT, 'art', p)
HOW = {  # picture, (box for the automatic cut) or None, outline of what to keep
    'in': (art('in/1.webp'), None, []),
    'it': (art('it/1.webp'), (34, 424, 960, 640), [(34, 1062), (38, 930), (46, 800), (60, 740), (62, 598), (80, 548), (190, 480), (350, 424), (376, 432), (426, 552), (462, 562), (464, 612), (490, 706), (560, 716), (640, 690), (760, 690), (960, 780), (994, 860), (994, 1062)]),
    'eg': (art('eg/1.webp'), None, [(0, 1085), (18, 960), (100, 905), (35, 783), (282, 543), (428, 672), (584, 497), (838, 768), (852, 850), (868, 960), (900, 1030), (960, 1045), (985, 1120), (830, 1140), (380, 1126), (250, 1100), (120, 1130)]),
    'jp': (sys.argv[1], None, [(100, 792), (230, 706), (330, 640), (398, 588), (440, 592), (470, 584), (505, 590), (532, 598), (585, 660), (650, 716), (725, 768), (782, 798), (780, 850), (700, 905), (560, 930), (440, 935), (300, 925), (170, 890), (104, 846)]),
    'br': (art('br/stamp.webp'), None, [(106, 244), (112, 236), (177, 212), (218, 199), (233, 156), (250, 130), (262, 123), (276, 122), (290, 131), (303, 156), (311, 178), (340, 168), (360, 161), (384, 167), (402, 183), (400, 215), (372, 240), (352, 262), (340, 270), (277, 264), (177, 251)]),
    'mx': (art('mx/stamp.webp'), (254, 100, 232, 220), [(254, 318), (254, 222), (260, 190), (273, 168), (286, 188), (288, 204), (294, 204), (296, 148), (304, 138), (318, 116), (325, 102), (334, 118), (348, 138), (352, 150), (352, 188), (374, 176), (390, 168), (397, 152), (405, 168), (424, 178), (436, 196), (438, 214), (464, 214), (484, 234), (484, 318)]),
}
for iso, (path, box, line) in HOW.items():
    img = cv2.imread(path); h, w = img.shape[:2]
    keep = np.zeros((h, w), np.uint8); 
    if line: cv2.fillPoly(keep, [np.array(line, np.int32)], 255, cv2.LINE_AA)
    if iso == 'in':  # traced by hand, part by part
        def part(*pts): cv2.fillPoly(keep, [np.array(pts, np.int32)], 255, cv2.LINE_AA)
        def turned(x, top, bottom, prof): part(*[(x - a, top + y) for y, a in prof], (x - prof[-1][1], bottom), (x + prof[-1][1], bottom), *[(x + a, top + y) for y, a in reversed(prof)])
        turned(512, 460, 735, [(0, 2), (14, 4), (30, 7), (50, 9), (62, 24), (80, 46), (92, 66), (112, 92), (135, 108), (158, 116), (182, 116), (204, 112), (222, 104), (240, 102)])
        for x in (370, 656): turned(x, 642, 770, [(0, 2), (18, 3), (28, 12), (38, 26), (52, 35), (68, 37), (72, 48), (82, 46), (84, 36)])
        part((260, 772), (260, 708), (264, 700), (270, 708), (272, 738), (277, 738), (277, 712), (281, 704), (285, 712), (286, 738), (314, 738), (314, 758), (422, 758), (422, 724), (605, 724), (605, 758), (712, 758), (712, 738), (738, 738), (740, 712), (744, 702), (749, 712), (750, 738), (755, 738), (756, 732), (760, 724), (765, 732), (766, 975), (260, 975))
        for x, top in ((94, 572), (932, 572)): turned(x, top, 975, [(0, 2), (16, 3), (22, 10), (32, 18), (42, 20), (44, 30), (50, 30), (54, 21), (72, 21), (76, 30), (90, 28), (94, 24), (180, 26), (186, 34), (198, 32), (202, 28), (284, 30), (290, 38), (302, 36), (306, 31)])
        for x, top in ((199, 698), (825, 698)): turned(x, top, 975, [(0, 2), (12, 3), (18, 9), (30, 14), (34, 20), (40, 20), (42, 14), (54, 14), (58, 19), (66, 18), (70, 16), (128, 18), (132, 24), (142, 22), (146, 18), (204, 20), (208, 26), (216, 24), (220, 20)])
        part((44, 966), (982, 966), (982, 1034), (44, 1034))
        for x, y, a in ((151, 945, 22), (84, 960, 20), (215, 974, 15), (874, 948, 20), (946, 956, 20), (822, 974, 14)): part((x, y), (x - a * .7, y + 25), (x - a, y + 70), (x - a, 1034), (x + a, 1034), (x + a, y + 70), (x + a * .7, y + 25))
    if iso == 'jp': cv2.circle(keep, (461, 509), 178, 255, -1, cv2.LINE_AA)
    if box:
        m = np.full((h, w), cv2.GC_BGD, np.uint8); x, y, bw, bh = box
        m[y:y + bh, x:x + bw] = cv2.GC_PR_BGD; m[keep > 127] = cv2.GC_PR_FGD
        if iso == 'it': m[780:1045, 90:950] = cv2.GC_FGD
        if iso == 'mx': m[225:310, 262:470] = cv2.GC_FGD
        cv2.grabCut(img, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
        got = np.where((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
        got[cv2.dilate(keep, np.ones((9, 9))) < 128] = 0
        n, part, size, _ = cv2.connectedComponentsWithStats(got)
        got = np.where(np.isin(part, [k for k in range(1, n) if size[k, 4] > 400]), 255, 0).astype(np.uint8)
        holes = 255 - got; n, part, size, _ = cv2.connectedComponentsWithStats(holes)  # fill windows and arches
        for k in range(1, n):
            if size[k, 4] < 2600 and size[k, 0] > 0 and size[k, 1] > 0: got[part == k] = 255
        keep = cv2.GaussianBlur(got, (0, 0), 1.1)
    ys, xs = np.where(keep > 60); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    cut = np.dstack([img, keep])[y0:y1, x0:x1].astype(np.float32); cut[..., :3] *= cut[..., 3:] / 255
    s = 360 / cut.shape[1]; cut = cv2.resize(cut, (360, round(cut.shape[0] * s)), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    P = 14; cut = np.clip(cv2.copyMakeBorder(cut, P, P, P, P, cv2.BORDER_CONSTANT), 0, 255)
    if s >= 1: cut[..., :3] = np.clip(cut[..., :3] * 1.35 - cv2.GaussianBlur(cut[..., :3], (0, 0), 2) * .35, 0, cut[..., 3:])
    a = cut[..., 3:] / 255
    # a raised gold rim, like the coasts on the owner's map stamp
    rim = cv2.GaussianBlur(cv2.dilate(cut[..., 3], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))), (0, 0), .8)[..., None] / 255
    lit = np.clip(.5 + (cv2.Sobel(rim[..., 0], cv2.CV_32F, 1, 1, ksize=3) * 0 + (np.roll(rim[..., 0], 2, 1) + np.roll(rim[..., 0], 2, 0) - 2 * rim[..., 0]) * -.4), 0, 1)[..., None]
    gold = np.array([60, 150, 205], np.float32) * (1 - lit) + np.array([150, 224, 252], np.float32) * lit
    out = np.dstack([gold * rim * (1 - a) + cut[..., :3], np.clip(rim * (1 - a) + a, 0, 1) * 255])
    al = np.maximum(out[..., 3:] / 255, 1e-3); out[..., :3] = np.clip(out[..., :3] / al, 0, 255)
    cv2.imwrite(os.path.join(ROOT, 'public/art', iso, 'landmark.webp'), out.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    print(iso, out.shape)
