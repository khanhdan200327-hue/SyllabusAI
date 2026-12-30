import haLongImg from '../assets/images/hero_ha_long_bay_1798467572471.jpg';
import muCangChaiImg from '../assets/images/hero_mu_cang_chai_1798467575429.jpg';
import hoiAnImg from '../assets/images/hero_hoi_an_1798467575950.jpg';
import fansipanImg from '../assets/images/hero_fansipan_1798467576226.jpg';
import trangAnImg from '../assets/images/hero_trang_an_1798467572508.jpg';

export interface LandmarkScene {
  id: string;
  name: string;
  shortLabel: string;
  tagline: string;
  region: string;
  heritageType: string;
  coordinates: string;
  imageUrl: string;
  imageAlt: string;
  /** Ambient particle tint in RGB triplet */
  particleRgb: string;
  /** Subtle gradient accent tint used on scrim/ambient glow */
  ambientTint: string;
  /** CSS fallback gradient if image fails to load */
  fallbackGradient: string;
  /** Object position for balanced desktop/ultrawide/mobile framing */
  objectPosition: string;
  description: string;
  bestSeason: string;
  elevationOrScale: string;
  elevationLabel: string;
  highlights: string[];
  isCustom?: boolean;
}

export const VIETNAM_LANDMARKS: LandmarkScene[] = [
  {
    id: 'ha-long',
    name: 'Vịnh Hạ Long',
    shortLabel: 'Hạ Long',
    tagline: 'Kỳ Quan Bất Tận',
    region: 'Quảng Ninh',
    heritageType: 'Di sản Thiên nhiên Thế giới',
    coordinates: '20.9101° N, 107.1839° E',
    imageUrl: haLongImg,
    imageAlt: 'Toàn cảnh Vịnh Hạ Long với hàng nghìn đảo đá vôi phủ xanh giữa mặt nước ngọc bích lúc bình minh',
    particleRgb: '253, 224, 155',
    ambientTint: 'rgba(16, 185, 129, 0.14)',
    fallbackGradient: 'linear-gradient(135deg, #072227 0%, #0d3b3e 45%, #1d2d3a 100%)',
    objectPosition: 'center 55%',
    description:
      'Hơn 1.600 đảo đá vôi và hòn núi karst vươn lên từ làn nước ngọc lục bảo, tạo nên không gian chiều sâu kỳ vĩ dưới ánh nắng sớm xuyên qua tầng mây dày.',
    bestSeason: 'Tháng 10 – Tháng 4',
    elevationLabel: 'Diện tích vùng lõi',
    elevationOrScale: '1.553 km²',
    highlights: [
      'Cấu trúc địa chất đá vôi hình thành hơn 500 triệu năm.',
      'Vịnh biển lặng sóng với hệ thống hang động thạch nhũ quy mô lớn.',
      'Thời khắc bình minh và hoàng hôn tạo độ tương phản sáng tối ấn tượng.',
    ],
  },
  {
    id: 'mu-cang-chai',
    name: 'Mù Cang Chải',
    shortLabel: 'Mù Cang Chải',
    tagline: 'Ruộng Bậc Thang Vàng',
    region: 'Yên Bái',
    heritageType: 'Danh thắng Quốc gia Đặc biệt',
    coordinates: '21.8492° N, 104.0853° E',
    imageUrl: muCangChaiImg,
    imageAlt: 'Những thửa ruộng bậc thang Mù Cang Chải uốn lượn vàng óng trong nắng sớm và sương mù Tây Bắc',
    particleRgb: '251, 191, 36',
    ambientTint: 'rgba(245, 158, 11, 0.15)',
    fallbackGradient: 'linear-gradient(135deg, #1f1b0d 0%, #443311 45%, #16241b 100%)',
    objectPosition: 'center 52%',
    description:
      'Hàng nghìn thửa ruộng bậc thang nối tiếp nhau theo triền núi Hoàng Liên Sơn, kết tinh giữa bàn tay lao động qua nhiều thế hệ và địa hình đồi núi hiểm trở.',
    bestSeason: 'Tháng 9 – Tháng 10',
    elevationLabel: 'Độ cao trung bình',
    elevationOrScale: '1.000 m',
    highlights: [
      'Mùa lúa chín nhuộm vàng cả sườn núi Đèo Khau Phạ và La Pán Tẩn.',
      'Đường cong đồng mức tạo cảm giác chuyển động 3D rõ nét từ trên cao.',
      'Sương sớm vờn quanh thung lũng tạo lớp chiều sâu không khí đặc trưng.',
    ],
  },
  {
    id: 'hoi-an',
    name: 'Phố Cổ Hội An',
    shortLabel: 'Hội An',
    tagline: 'Ánh Đèn Di Sản',
    region: 'Quảng Nam',
    heritageType: 'Di sản Văn hóa Thế giới',
    coordinates: '15.8801° N, 108.3380° E',
    imageUrl: hoiAnImg,
    imageAlt: 'Phố Cổ Hội An về đêm bên dòng sông Thu Bồn rực sáng ánh đèn lồng vàng phản chiếu xuống mặt nước',
    particleRgb: '253, 186, 116',
    ambientTint: 'rgba(249, 115, 22, 0.14)',
    fallbackGradient: 'linear-gradient(135deg, #0b1630 0%, #1c2b4a 45%, #3b2210 100%)',
    objectPosition: 'center 58%',
    description:
      'Đô thị thương cảng cổ lưu giữ trọn vẹn kiến trúc nhà gỗ mái ngói rêu phong và tường vàng đặc trưng, rực rỡ ánh đèn lồng lụa phản chiếu xuống mặt sông Thu Bồn.',
    bestSeason: 'Tháng 2 – Tháng 5',
    elevationLabel: 'Số di tích kiến trúc',
    elevationOrScale: '1.360+',
    highlights: [
      'Tương phản nhiệt độ màu giữa bầu trời xanh thẳm và sắc đèn hổ phách ấm.',
      'Giao thoa kiến trúc Việt, Hoa, Nhật xuyên suốt hơn 4 thế kỷ.',
      'Nhịp sống bình yên bên bến thuyền gỗ và những tuyến phố đi bộ cổ kính.',
    ],
  },
  {
    id: 'fansipan',
    name: 'Đỉnh Fansipan',
    shortLabel: 'Fansipan',
    tagline: 'Nóc Nhà Đông Dương',
    region: 'Lào Cai',
    heritageType: 'Đỉnh núi cao nhất Đông Dương',
    coordinates: '22.3033° N, 103.7751° E',
    imageUrl: fansipanImg,
    imageAlt: 'Đỉnh núi Fansipan vươn cao trên biển mây vàng rực rỡ lúc chạng vạng tại dãy Hoàng Liên Sơn',
    particleRgb: '186, 230, 253',
    ambientTint: 'rgba(56, 189, 248, 0.14)',
    fallbackGradient: 'linear-gradient(135deg, #081226 0%, #1b2845 50%, #3d2c20 100%)',
    objectPosition: 'center 46%',
    description:
      'Vươn cao trên dãy Hoàng Liên Sơn hùng vĩ, đỉnh Fansipan mở ra tầm nhìn 360 độ xuyên qua biển mây bồng bềnh và những triền đá granite sắc cạnh đầy khí phách.',
    bestSeason: 'Tháng 11 – Tháng 3',
    elevationLabel: 'Độ cao đỉnh núi',
    elevationOrScale: '3.143 m',
    highlights: [
      'Hiện tượng biển mây cuồn cuộn bao phủ dưới chân các đỉnh núi đá.',
      'Ánh nắng bình minh chạm vào sườn đá tạo khối tương phản rõ ràng.',
      'Hệ sinh thái rừng nguyên sinh và quần thể kiến trúc tâm linh trên mây.',
    ],
  },
  {
    id: 'trang-an',
    name: 'Tràng An',
    shortLabel: 'Tràng An',
    tagline: 'Non Nước Hữu Tình',
    region: 'Ninh Bình',
    heritageType: 'Di sản Hỗn hợp Thế giới',
    coordinates: '20.2506° N, 105.9182° E',
    imageUrl: trangAnImg,
    imageAlt: 'Quần thể danh thắng Tràng An Ninh Bình với núi đá vôi dựng đứng soi bóng xuống dòng sông xanh uốn lượn',
    particleRgb: '254, 240, 138',
    ambientTint: 'rgba(20, 184, 166, 0.14)',
    fallbackGradient: 'linear-gradient(135deg, #071e1a 0%, #13382c 50%, #243026 100%)',
    objectPosition: 'center 55%',
    description:
      'Dòng sông xanh uốn lượn giữa những vách đá vôi phủ kín rừng nhiệt đới, kết nối hệ thống hang động xuyên thủy và di chỉ lịch sử cố đô Hoa Lư ngàn năm.',
    bestSeason: 'Tháng 1 – Tháng 5',
    elevationLabel: 'Diện tích quần thể',
    elevationOrScale: '6.172 ha',
    highlights: [
      'Sở hữu danh hiệu Di sản Văn hóa & Thiên nhiên Hỗn hợp của UNESCO.',
      'Tia nắng sớm chiếu xiên qua khe núi tạo lớp sương mỏng giàu chiều sâu.',
      'Hành trình thuyền nan êm ả giữ trọn vẻ tĩnh lặng nguyên sơ.',
    ],
  },
];

export function pickRandomLandmarkIndex(excludeIndex?: number): number {
  if (VIETNAM_LANDMARKS.length <= 1) return 0;
  let next = Math.floor(Math.random() * VIETNAM_LANDMARKS.length);
  if (excludeIndex !== undefined && next === excludeIndex) {
    next = (next + 1 + Math.floor(Math.random() * (VIETNAM_LANDMARKS.length - 1))) % VIETNAM_LANDMARKS.length;
  }
  return next;
}
