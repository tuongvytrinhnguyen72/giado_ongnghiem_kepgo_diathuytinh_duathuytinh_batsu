export type EquipmentId =
  | 'rack'
  | 'clamp'
  | 'watchGlass'
  | 'stirringRod'
  | 'evaporatingDish';

export interface EquipmentInfo {
  id: EquipmentId;
  order: number;
  name: string;
  shortName: string;
  material: string;
  usage: string;
  safetyNote: string;
  demoActionLabel: string;
  demoActiveHint: string;
  mouseHint: string;
  worldPosition: [number, number, number];
  labelOffset: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

export const OVERVIEW_CAMERA = {
  position: [0, 3.05, 6.45] as [number, number, number],
  target: [0, 0.36, 0.1] as [number, number, number],
};

export const EQUIPMENT_LIST: EquipmentInfo[] = [
  {
    id: 'rack',
    order: 1,
    name: 'Giá để ống nghiệm',
    shortName: 'Giá ống nghiệm',
    material:
      'Gỗ tự nhiên (240 × 70 × 85 mm, 6 lỗ Ø 21 mm, 6 cọc úp 60 mm) · Ống nghiệm trống 15 cm (75–200 mm)',
    usage:
      'Dùng để cắm giữ thẳng đứng các ống nghiệm thủy tinh trống (dài 75–200 mm) ở hàng lỗ sau và úp ngược lên 6 cọc gỗ 60 mm phía trước cho ráo nước.',
    safetyNote:
      'Đặt giá trên mặt bàn phẳng, cắm ống nghiệm nhẹ nhàng vào lỗ Ø 21 mm hoặc úp ráo lên cọc gỗ cao 60 mm.',
    demoActionLabel: 'Đặt ống nghiệm vào giá',
    demoActiveHint:
      'Đang minh họa: Nhấc và đặt ống nghiệm trống gọn gàng vào lỗ Ø 21 mm trên giá gỗ.',
    mouseHint:
      'Nhấp để xem cách dùng, hoặc bấm giữ kéo ống nghiệm / giá gỗ di chuyển trực tiếp bằng chuột.',
    worldPosition: [-3.1, 0, -0.15],
    labelOffset: [0, 1.05, 0],
    cameraPosition: [-2.25, 1.38, 2.15],
    cameraTarget: [-3.1, 0.42, -0.15],
  },
  {
    id: 'clamp',
    order: 2,
    name: 'Kẹp ống nghiệm bằng gỗ',
    shortName: 'Kẹp gỗ',
    material: 'Gỗ cứng sẫm màu, lò xo và chốt thép đàn hồi · Ống nghiệm trống 15 cm (75–200 mm)',
    usage:
      'Dùng để kẹp giữ ống nghiệm (dài 75–200 mm) khi đun nóng trên ngọn lửa đèn cồn hoặc khi thao tác với hóa chất nóng, ăn mòn.',
    safetyNote:
      'Quy tắc SGK: Luôn kẹp ống nghiệm ở vị trí khoảng 1/3 chiều dài tính từ miệng ống xuống.',
    demoActionLabel: 'Kẹp ống nghiệm đúng 1/3',
    demoActiveHint:
      'Đang minh họa: Bóp mở ngàm và kẹp chặt ống nghiệm tại đúng vạch 1/3 tính từ miệng ống.',
    mouseHint:
      'Nhấp để xem cách dùng, hoặc bấm giữ kéo kẹp gỗ di chuyển tự do và kẹp tại vạch 1/3.',
    worldPosition: [-1.45, 0, 0.45],
    labelOffset: [0, 0.85, 0],
    cameraPosition: [-0.73, 1.24, 2.36],
    cameraTarget: [-1.45, 0.54, 0.35],
  },
  {
    id: 'watchGlass',
    order: 3,
    name: 'Đĩa thủy tinh (mặt kính đồng hồ)',
    shortName: 'Đĩa thủy tinh',
    material: 'Thủy tinh trong suốt (n = 1.50)',
    usage:
      'Dùng để đựng một lượng nhỏ chất rắn, tinh thể khi cân, phơi khô hoặc quan sát trực tiếp màu sắc, trạng thái mẫu vật.',
    safetyNote:
      'Không đun trực tiếp đĩa thủy tinh trên ngọn lửa trần để tránh nứt vỡ do sốc nhiệt.',
    demoActionLabel: 'Rắc mẫu tinh thể quan sát',
    demoActiveHint:
      'Đang minh họa: Dùng thìa xúc rắc một ít tinh thể mẫu chất lên lòng đĩa thủy tinh.',
    mouseHint:
      'Nhấp vào đĩa thủy tinh để xem cách dùng, hoặc bấm giữ kéo để di chuyển đĩa trên mặt bàn.',
    worldPosition: [0.0, 0, 0.35],
    labelOffset: [0, 0.52, 0],
    cameraPosition: [0.34, 0.96, 1.77],
    cameraTarget: [0.06, 0.16, 0.35],
  },
  {
    id: 'stirringRod',
    order: 4,
    name: 'Đũa thủy tinh',
    shortName: 'Đũa thủy tinh',
    material: 'Thủy tinh đặc dài 20 cm, hai đầu bo tròn',
    usage:
      'Dùng để khuấy đều hỗn hợp dung dịch giúp chất rắn tan nhanh hơn, hoặc dẫn dòng chất lỏng khi rót.',
    safetyNote:
      'Khuấy nhẹ tay theo vòng tròn, tránh để đầu đũa va đập mạnh vào thành và đáy cốc thủy tinh.',
    demoActionLabel: 'Khuấy tan dung dịch',
    demoActiveHint:
      'Đang minh họa: Nhúng đũa thủy tinh 20 cm vào cốc dung dịch và khuấy tròn nhẹ nhàng.',
    mouseHint:
      'Nhấp đũa thủy tinh để xem cách dùng, hoặc giữ chuột xoay tròn để tự khuấy dung dịch.',
    worldPosition: [1.52, 0, 0.42],
    labelOffset: [0, 0.65, 0],
    cameraPosition: [2.1, 1.32, 2.27],
    cameraTarget: [1.58, 0.36, 0.36],
  },
  {
    id: 'evaporatingDish',
    order: 5,
    name: 'Bát sứ',
    shortName: 'Bát sứ',
    material: 'Sứ trắng tráng men bóng có mỏ rót liền thành, chịu nhiệt',
    usage:
      'Dùng để đựng, trộn hóa chất, đun nóng hoặc cô đặc dung dịch nhằm thu lấy tinh thể chất rắn sau khi bay hơi dung môi.',
    safetyNote:
      'Đặt bát sứ lên lưới tản nhiệt phía trên ngọn lửa vừa phải; dùng kẹp chuyên dụng khi bát còn nóng.',
    demoActionLabel: 'Đun cô đặc trên lưới nhiệt',
    demoActiveHint:
      'Đang minh họa: Rót dung dịch vào bát sứ và đặt lên lưới tản nhiệt phía trên ngọn lửa nhẹ để cô đặc.',
    mouseHint:
      'Nhấp vào bát sứ để xem cách dùng, hoặc kéo bát lên lưới tản nhiệt và nhấp đèn cồn.',
    worldPosition: [3.1, 0, 0.12],
    labelOffset: [0, 0.56, 0],
    cameraPosition: [3.78, 1.24, 1.72],
    cameraTarget: [3.1, 0.24, 0.04],
  },
];

export const EQUIPMENT_MAP: Record<EquipmentId, EquipmentInfo> = Object.fromEntries(
  EQUIPMENT_LIST.map((item) => [item.id, item]),
) as Record<EquipmentId, EquipmentInfo>;
