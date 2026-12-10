export type EffortLevel = 'quick' | 'medium' | 'hard' | 'longterm';

export interface LeafCriterion {
  id: string;
  title: string;
  maxPoints: number;
  effort: EffortLevel;
  autoEvaluated?: boolean;
  requiresGpa?: boolean;
  hint: string;
  defaultSampleScore?: number;
}

export interface SubGroup {
  id: string;
  code: string;
  title: string;
  maxPoints: number;
  criteria: LeafCriterion[];
}

export interface MainGroup {
  id: string;
  code: string;
  shortTitle: string;
  title: string;
  maxPoints: number;
  subGroups: SubGroup[];
}

export interface RubricConfig {
  semester: string;
  source: string;
  totalMax: number;
  groups: MainGroup[];
}

export const EFFORT_META: Record<
  EffortLevel,
  { label: string; weight: number; timeHint: string }
> = {
  quick: { label: 'Rất nhanh', weight: 1, timeHint: '15–60 phút / online' },
  medium: { label: 'Dễ làm', weight: 2, timeHint: '1–2 buổi / sự kiện' },
  hard: { label: 'Cần đầu tư', weight: 4, timeHint: 'Vài tuần / CLB / kỹ năng' },
  longterm: { label: 'Dài hạn / Giải thưởng', weight: 7, timeHint: 'Cả kỳ / chứng chỉ / giải' },
};

export const HUST_RUBRIC_2026_1: RubricConfig = {
  semester: '2026-1',
  source: 'ctsv.hust.edu.vn/cham-diem-ren-luyen',
  totalMax: 100,
  groups: [
    {
      id: 'g1',
      code: 'Nhóm 1',
      shortTitle: 'Pháp luật & Quy chế',
      title: 'Chấp hành pháp luật và nội quy, quy chế của nhà trường',
      maxPoints: 25,
      subGroups: [
        {
          id: 'g1_1',
          code: '1.1',
          title: 'Chấp hành các quy định của pháp luật đối với công dân',
          maxPoints: 15,
          criteria: [
            {
              id: 'c1_1_1',
              title: 'Hiểu biết và chấp hành pháp luật của Nhà nước, quy định của nhà trường và nơi cư trú',
              maxPoints: 6,
              effort: 'quick',
              hint: 'Minh chứng hoạt động phổ biến pháp luật / cam kết chấp hành trên iCTSV.',
              defaultSampleScore: 6,
            },
            {
              id: 'c1_1_2',
              title: 'Tham gia Sinh hoạt công dân do nhà trường tổ chức',
              maxPoints: 6,
              effort: 'quick',
              hint: 'Tham dự & hoàn thành bài thu hoạch tuần Sinh hoạt công dân.',
              defaultSampleScore: 6,
            },
            {
              id: 'c1_1_3',
              title: 'Khai báo thông tin liên lạc và nơi cư trú theo yêu cầu của Đại học',
              maxPoints: 4,
              effort: 'quick',
              hint: 'Cập nhật đầy đủ hồ sơ sinh viên và địa chỉ tạm trú trên cổng CTSV.',
              defaultSampleScore: 4,
            },
          ],
        },
        {
          id: 'g1_2',
          code: '1.2',
          title: 'Chấp hành nội quy, quy chế và các quy định của Đại học',
          maxPoints: 15,
          criteria: [
            {
              id: 'c1_2_1',
              title: 'Tham gia Họp lớp thường kỳ do Trường/Khoa tổ chức',
              maxPoints: 6,
              effort: 'quick',
              hint: 'Điểm danh đầy đủ buổi họp lớp đầu/cuối kỳ với GVCN.',
              defaultSampleScore: 6,
            },
            {
              id: 'c1_2_2',
              title: 'Nắm vững quy định và quy chế của nhà trường',
              maxPoints: 6,
              effort: 'quick',
              hint: 'Hoàn thành bài kiểm tra trắc nghiệm quy chế học tập & CTSV trên hệ thống.',
              defaultSampleScore: 0,
            },
            {
              id: 'c1_2_3',
              title: 'Hoàn thành mục tiêu cam kết học tập và rèn luyện (Kết quả GPA và điểm rèn luyện cuối kỳ đạt từ mức đăng ký đầu kỳ trở lên)',
              maxPoints: 6,
              effort: 'medium',
              requiresGpa: true,
              hint: 'Đạt GPA và ĐRL cuối kỳ bằng hoặc cao hơn mức đã cam kết đầu kỳ.',
              defaultSampleScore: 0,
            },
          ],
        },
      ],
    },
    {
      id: 'g2',
      code: 'Nhóm 2',
      shortTitle: 'Học tập & Nghiên cứu',
      title: 'Trách nhiệm, tinh thần và thái độ trong học tập',
      maxPoints: 20,
      subGroups: [
        {
          id: 'g2_1',
          code: '2.1',
          title: 'Trách nhiệm và thái độ tham gia các hoạt động học tập',
          maxPoints: 15,
          criteria: [
            {
              id: 'c2_1_1',
              title: 'Có kế hoạch học tập và rèn luyện phù hợp được thầy cô ghi nhận',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Nộp kế hoạch học tập đầu kỳ và được cố vấn học tập xác nhận.',
              defaultSampleScore: 3,
            },
            {
              id: 'c2_1_2',
              title: 'Tham gia hoạt động, sự kiện liên quan đến NCKH, học thuật, chuyên môn',
              maxPoints: 3,
              effort: 'medium',
              hint: 'Check-in hội thảo học thuật, seminar khoa/viện trên iCTSV.',
              defaultSampleScore: 3,
            },
            {
              id: 'c2_1_3',
              title: 'Tham gia các buổi tư vấn xây dựng kế hoạch, động lực học tập phù hợp',
              maxPoints: 3,
              effort: 'medium',
              hint: 'Tham dự buổi tư vấn học tập, workshop phương pháp học.',
              defaultSampleScore: 3,
            },
            {
              id: 'c2_1_4',
              title: 'Tham gia hoạt động hướng nghiệp, tìm kiếm thông tin việc làm',
              maxPoints: 3,
              effort: 'medium',
              hint: 'Tham gia Job Fair, Company Tour, talkshow tuyển dụng doanh nghiệp.',
              defaultSampleScore: 3,
            },
            {
              id: 'c2_1_5',
              title: 'Tham gia khóa đào tạo kỹ năng nghề nghiệp, kỹ năng bổ trợ chuyên môn',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Hoàn thành khóa kỹ năng chuyên môn/nghề nghiệp có minh chứng.',
              defaultSampleScore: 0,
            },
            {
              id: 'c2_1_6',
              title: 'Chủ động xây dựng, hoàn thiện và cập nhật Portfolio cá nhân theo từng học kỳ.',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Cập nhật hồ sơ Portfolio cá nhân trên cổng CTSV trong kỳ.',
              defaultSampleScore: 3,
            },
          ],
        },
        {
          id: 'g2_2',
          code: '2.2',
          title: 'Trách nhiệm và tinh thần tham gia các kỳ thi, cuộc thi',
          maxPoints: 12,
          criteria: [
            {
              id: 'c2_2_1',
              title: 'Tham gia công bố khoa học tại Hội nghị hoặc tạp chí khoa học chuyên ngành',
              maxPoints: 6,
              effort: 'longterm',
              hint: 'Có bài báo khoa học hoặc báo cáo tại Hội nghị SV NCKH.',
              defaultSampleScore: 0,
            },
            {
              id: 'c2_2_2',
              title: 'Tham gia các cuộc thi Olympic cấp Đại học, cấp quốc gia, quốc tế',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Đăng ký dự thi Olympic Toán, Tin, Lý, Cơ học, Tiếng Anh cấp ĐH trở lên.',
              defaultSampleScore: 0,
            },
            {
              id: 'c2_2_3',
              title: 'Thành viên CLB học thuật, Lab nghiên cứu, nhóm nghiên cứu, nhóm khởi nghiệp',
              maxPoints: 6,
              effort: 'medium',
              hint: 'Xác nhận thành viên từ chủ nhiệm CLB học thuật hoặc giảng viên hướng dẫn Lab.',
              defaultSampleScore: 0,
            },
          ],
        },
        {
          id: 'g2_3',
          code: '2.3',
          title: 'Tinh thần vượt khó, phấn đấu vươn lên trong học tập',
          maxPoints: 8,
          criteria: [
            {
              id: 'c2_3_1',
              title: 'Có nỗ lực trong học tập (GPA kỳ đánh giá cao hơn kỳ trước, giảm mức cảnh báo học tập, hoặc duy trì điểm GPA trên 3.2).',
              maxPoints: 6,
              effort: 'hard',
              autoEvaluated: true,
              requiresGpa: true,
              hint: 'Hệ thống tự động chấm khi có điểm GPA kỳ này (không cần tải minh chứng).',
              defaultSampleScore: 0,
            },
            {
              id: 'c2_3_2',
              title: 'Tham gia các hoạt động tăng cường kỹ năng sử dụng ngoại ngữ được nhà trường ghi nhận',
              maxPoints: 6,
              effort: 'medium',
              hint: 'Tham gia CLB tiếng Anh, sự kiện ngoại ngữ hoặc khóa bổ trợ được ghi nhận trên iCTSV.',
              defaultSampleScore: 0,
            },
            {
              id: 'c2_3_3',
              title: 'Có chứng chỉ ngoại ngữ quốc tế hoặc tương đương đạt mức TOEIC 600 điểm trở lên (còn hạn)',
              maxPoints: 6,
              effort: 'longterm',
              hint: 'Tải lên chứng chỉ TOEIC ≥ 600 / IELTS / JLPT tương đương còn hiệu lực.',
              defaultSampleScore: 0,
            },
            {
              id: 'c2_3_4',
              title: 'Được doanh nghiệp tuyển dụng là thực tập sinh và có thời gian thực tập hơn 30 ngày',
              maxPoints: 6,
              effort: 'longterm',
              hint: 'Minh chứng hợp đồng / xác nhận thực tập tại doanh nghiệp trên 30 ngày.',
              defaultSampleScore: 0,
            },
          ],
        },
      ],
    },
    {
      id: 'g3',
      code: 'Nhóm 3',
      shortTitle: 'Hoạt động CT-XH & Thể thao',
      title: 'Trách nhiệm tham gia hoạt động chính trị - xã hội, văn hoá, văn nghệ, thể thao, phòng chống tội phạm, tệ nạn xã hội',
      maxPoints: 20,
      subGroups: [
        {
          id: 'g3_1',
          code: '3.1',
          title: 'Trách nhiệm và hiệu quả tham gia các hoạt động rèn luyện về chính trị, xã hội, văn hóa, văn nghệ, thể thao',
          maxPoints: 15,
          criteria: [
            {
              id: 'c3_1_1',
              title: 'Tham gia sự kiện chính trị - xã hội (các Đại hội, Hội nghị, cuộc họp của tổ chức Đảng, Đoàn - Hội từ cấp Chi bộ, Chi đoàn, Chi hội trở lên... và các chương trình mang tính chính trị - xã hội khác).',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Điểm danh Đại hội Chi đoàn, sự kiện Đoàn - Hội trên iCTSV.',
              defaultSampleScore: 3,
            },
            {
              id: 'c3_1_2',
              title: 'Tham gia cổ vũ các hoạt động phong trào văn hóa, thể thao',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Check-in cổ vũ giải bóng đá, văn nghệ cấp Khoa/Trường.',
              defaultSampleScore: 3,
            },
            {
              id: 'c3_1_3',
              title: 'Tham gia các hoạt động thể dục nâng cao sức khỏe được tổ chức bởi các đơn vị hợp pháp',
              maxPoints: 4,
              effort: 'medium',
              hint: 'Tham gia giải chạy bộ online/offline hoặc sự kiện rèn luyện thể lực.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_1_4',
              title: 'Tham gia các cuộc thi văn hóa, văn nghệ do các tổ chức, đơn vị hợp pháp tổ chức (hát, múa, nhảy, nhạc cụ, hội họa...).',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Dự thi các cuộc thi văn nghệ cấp Trường/Khoa trở lên.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_1_5',
              title: 'Tham gia các giải thể thao do các tổ chức, đơn vị hợp pháp tổ chức (các môn thể thao chính thức như: chạy, bóng đá, cờ vua, bóng chuyền...).',
              maxPoints: 6,
              effort: 'medium',
              hint: 'Đăng ký thi đấu các giải thể thao chính thức có danh sách/chứng nhận.',
              defaultSampleScore: 6,
            },
            {
              id: 'c3_1_6',
              title: 'Tham gia các khóa đào tạo kỹ năng mềm do các đơn vị được Nhà trường công nhận tổ chức.',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Hoàn thành khóa kỹ năng mềm có chứng chỉ được Nhà trường công nhận.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_1_7',
              title: 'Thành viên CLB/Tổ/Đội/Nhóm SV hợp pháp, hoạt động về văn nghệ, thể thao, tình nguyện, sở thích',
              maxPoints: 6,
              effort: 'medium',
              hint: 'Xác nhận thành viên CLB trực thuộc Hội Sinh viên / Đoàn Thanh niên.',
              defaultSampleScore: 0,
            },
          ],
        },
        {
          id: 'g3_2',
          code: '3.2',
          title: 'Tham gia các hoạt động công ích, tình nguyện, công tác xã hội',
          maxPoints: 12,
          criteria: [
            {
              id: 'c3_2_1',
              title: 'Tham gia hoạt động khảo sát thông tin do Đại học thực hiện',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Hoàn thành các biểu mẫu khảo sát sinh viên trên CTSV/email trường.',
              defaultSampleScore: 3,
            },
            {
              id: 'c3_2_2',
              title: 'Tham gia các hoạt động tình nguyện (hỗ trợ địa phương, bảo đảm an toàn giao thông khu vực cổng trường, hỗ trợ tổ chức các chương trình và sự kiện của Đại học/Trường/Khoa).',
              maxPoints: 3,
              effort: 'medium',
              hint: 'Đăng ký tình nguyện viên hỗ trợ sự kiện trên iCTSV.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_2_3',
              title: 'Tham gia phong trào "cốc trà đá vì cộng đồng", "tuổi trẻ Bách khoa Nhân ái"',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Đóng góp/tham gia chiến dịch gây quỹ cộng đồng do Đoàn - Hội phát động.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_2_4',
              title: 'Tham gia hiến máu nhân đạo do Đại học và các tổ chức hợp pháp phát động, tổ chức',
              maxPoints: 6,
              effort: 'medium',
              hint: 'Nộp giấy chứng nhận hiến máu nhân đạo trong học kỳ.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_2_5',
              title: 'Tham gia các hoạt động phổ biến, tìm hiểu bản sắc văn hóa dân tộc, văn hóa địa phương, văn hóa trường học,…',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Tham dự sự kiện văn hóa, triển lãm hoặc quiz tìm hiểu văn hóa.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_2_6',
              title: 'Tham gia các đội hình hoặc chiến dịch tình nguyện trong và ngoài Nhà trường (Mùa hè xanh, Tình nguyện mùa đông, Tiếp sức mùa thi, Tư vấn viên đồng đẳng...)',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Tham gia chiến dịch tình nguyện dài ngày có giấy xác nhận.',
              defaultSampleScore: 0,
            },
          ],
        },
        {
          id: 'g3_3',
          code: '3.3',
          title: 'Tham gia tuyên truyền, phòng chống tội phạm và tệ nạn xã hội',
          maxPoints: 6,
          criteria: [
            {
              id: 'c3_3_1',
              title: 'Tham gia bảo vệ cảnh quan, môi trường, nếp sống văn minh nơi công cộng.',
              maxPoints: 4,
              effort: 'medium',
              hint: 'Tham gia ngày Chủ nhật xanh, thu gom rác, chiến dịch môi trường.',
              defaultSampleScore: 4,
            },
            {
              id: 'c3_3_2',
              title: 'Tham gia các hoạt động đảm bảo an ninh, trật tự và an toàn trường học.',
              maxPoints: 4,
              effort: 'medium',
              hint: 'Tham dự tập huấn PCCC, an toàn giao thông hoặc hỗ trợ trật tự.',
              defaultSampleScore: 0,
            },
            {
              id: 'c3_3_3',
              title: 'Tham gia các diễn đàn sinh viên, các buổi toạ đàm xây dựng quy định, quy chế và pháp luật',
              maxPoints: 4,
              effort: 'quick',
              hint: 'Tham dự đối thoại sinh viên, tọa đàm pháp luật trên iCTSV.',
              defaultSampleScore: 4,
            },
          ],
        },
      ],
    },
    {
      id: 'g4',
      code: 'Nhóm 4',
      shortTitle: 'Ý thức công dân & Cộng đồng',
      title: 'Điểm ý thức công dân trong quan hệ cộng đồng',
      maxPoints: 15,
      subGroups: [
        {
          id: 'g4_1',
          code: '4.1',
          title: 'Tham gia tuyên truyền các chủ trương của Đảng, chính sách, pháp luật của Nhà nước trong cộng đồng',
          maxPoints: 12,
          criteria: [
            {
              id: 'c4_1_1',
              title: 'Có hành động tích cực trên không gian mạng, phù hợp với chủ trương của Đại học và đường lối, chính sách của Nhà nước.',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Chia sẻ/tương tác tích cực chiến dịch truyền thông chính thống của Đại học.',
              defaultSampleScore: 3,
            },
            {
              id: 'c4_1_2',
              title: 'Tham gia tuyên truyền đường lối của Đảng, pháp luật của Nhà nước, quy định của nơi cư trú hoặc quy chế của Đại học được các cấp có thẩm quyền xác nhận.',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Tham gia chiến dịch truyền thông có xác nhận của Đoàn/Hội.',
              defaultSampleScore: 3,
            },
            {
              id: 'c4_1_3',
              title: 'Tham gia các hoạt động phổ biến chủ trương của Đảng, chính sách, pháp luật của Nhà nước',
              maxPoints: 4,
              effort: 'quick',
              hint: 'Tham dự buổi phổ biến pháp luật / thi trực tuyến tìm hiểu pháp luật trên iCTSV.',
              defaultSampleScore: 0,
            },
            {
              id: 'c4_1_4',
              title: 'Tham gia các cuộc thi tìm hiểu lịch sử, văn hóa, truyền thống dân tộc',
              maxPoints: 4,
              effort: 'quick',
              hint: 'Làm bài thi trắc nghiệm trực tuyến tìm hiểu lịch sử/truyền thống.',
              defaultSampleScore: 0,
            },
            {
              id: 'c4_1_5',
              title: 'Góp phần xây dựng tốt hình ảnh sinh viên Bách khoa với các cơ quan, tổ chức hay doanh nghiệp được Đại học ghi nhận',
              maxPoints: 4,
              effort: 'medium',
              hint: 'Đại sứ sinh viên, hỗ trợ đón tiếp đối tác/doanh nghiệp được ghi nhận.',
              defaultSampleScore: 4,
            },
          ],
        },
        {
          id: 'g4_2',
          code: '4.2',
          title: 'Trách nhiệm tham gia các hoạt động xã hội được ghi nhận, biểu dương khen thưởng',
          maxPoints: 12,
          criteria: [
            {
              id: 'c4_2_1',
              title: 'Được giấy khen, bằng khen của tổ chức Đoàn, Hội, Đại học hoặc chính quyền địa phương',
              maxPoints: 6,
              effort: 'longterm',
              hint: 'Tải lên ảnh/bản scan giấy khen trong học kỳ.',
              defaultSampleScore: 0,
            },
            {
              id: 'c4_2_2',
              title: 'Đạt loại Khá trở lên khi tham gia học "Lớp bồi dưỡng nhận thức về Đảng".',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Chứng nhận hoàn thành lớp Cảm tình Đảng loại Khá trở lên.',
              defaultSampleScore: 0,
            },
            {
              id: 'c4_2_3',
              title: 'Được kết nạp Đảng hoặc được chuyển Đảng chính thức.',
              maxPoints: 6,
              effort: 'longterm',
              hint: 'Quyết định kết nạp Đảng hoặc công nhận Đảng viên chính thức.',
              defaultSampleScore: 0,
            },
            {
              id: 'c4_2_4',
              title: 'Được cơ quan, công ty hoặc tổ chức hợp pháp nơi thực tập đánh giá hoàn thành tốt nhiệm vụ trở lên',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Phiếu đánh giá thực tập có dấu xác nhận của đơn vị tiếp nhận.',
              defaultSampleScore: 0,
            },
          ],
        },
      ],
    },
    {
      id: 'g5',
      code: 'Nhóm 5',
      shortTitle: 'Cán bộ & Thành tích đặc biệt',
      title: 'Trách nhiệm và kết quả tham gia công tác cán bộ lớp, công tác đoàn thể, các tổ chức khác của nhà trường hoặc có thành tích xuất sắc trong học tập và rèn luyện được cơ quan có thẩm quyền khen thưởng',
      maxPoints: 20,
      subGroups: [
        {
          id: 'g5_1',
          code: '5.1',
          title: 'Tham gia công tác cán bộ tại Lớp, tổ chức Đoàn - Hội, Tổ/Đội/CLB hợp pháp',
          maxPoints: 6,
          criteria: [
            {
              id: 'c5_1_1',
              title: 'Cán bộ Lớp, Chi bộ, Đoàn - Hội, Tổ/Đội/CLB, trưởng nhóm SV NCKH hoàn thành xuất sắc nhiệm vụ trong kỳ.',
              maxPoints: 6,
              effort: 'hard',
              hint: 'Đảm nhận vai trò cán bộ và được đánh giá hoàn thành xuất sắc.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_1_2',
              title: 'Cán bộ Lớp, Chi bộ, Đoàn - Hội, Tổ/Đội/CLB, trưởng nhóm SV NCKH hoàn thành tốt nhiệm vụ trong kỳ.',
              maxPoints: 4,
              effort: 'hard',
              hint: 'Đảm nhận vai trò cán bộ và được đánh giá hoàn thành tốt.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_1_3',
              title: 'Cán bộ Lớp, Chi bộ, Đoàn - Hội, Tổ/Đội/CLB, trưởng nhóm SV NCKH hoàn thành nhiệm vụ trong kỳ.',
              maxPoints: 3,
              effort: 'medium',
              hint: 'Đảm nhận vai trò cán bộ và hoàn thành nhiệm vụ cơ bản.',
              defaultSampleScore: 0,
            },
          ],
        },
        {
          id: 'g5_2',
          code: '5.2',
          title: 'Hỗ trợ và tham gia tích cực vào các hoạt động chung của Đại học/Trường/Khoa/Lớp',
          maxPoints: 10,
          criteria: [
            {
              id: 'c5_2_1',
              title: 'Thành viên tích cực thuộc các Tổ/Đội/CLB, nhóm SV NCKH tham gia hỗ trợ triển khai hoạt động của Lớp, Khoa, Trường hoặc Đại học.',
              maxPoints: 6,
              effort: 'medium',
              hint: 'Được CLB / nhóm NCKH xác nhận hỗ trợ tích cực triển khai sự kiện.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_2_2',
              title: 'Tham gia hỗ trợ triển khai hoạt động của Lớp, Khoa, Trường hoặc Đại học và hoàn thành tốt nhiệm vụ được giao.',
              maxPoints: 4,
              effort: 'medium',
              hint: 'Đăng ký CTV hỗ trợ sự kiện khoa/trường và hoàn thành tốt.',
              defaultSampleScore: 4,
            },
            {
              id: 'c5_2_3',
              title: 'Tham gia hỗ trợ triển khai hoạt động của Lớp, Khoa, Trường hoặc Đại học và hoàn thành nhiệm vụ được giao.',
              maxPoints: 3,
              effort: 'quick',
              hint: 'Hỗ trợ tổ chức hoạt động lớp/khoa ở mức hoàn thành nhiệm vụ.',
              defaultSampleScore: 3,
            },
          ],
        },
        {
          id: 'g5_3',
          code: '5.3',
          title: 'Có các thành tích trong NCKH, cuộc thi KHKT, khởi nghiệp và các hoạt động khác dành cho sinh viên được cấp có thẩm quyền khen thưởng',
          maxPoints: 15,
          criteria: [
            {
              id: 'c5_3_1',
              title: 'Đạt giải trong các cuộc thi chính thức cấp Quốc gia, cấp Quốc tế.',
              maxPoints: 15,
              effort: 'longterm',
              hint: 'Bằng khen / giấy chứng nhận giải thưởng cấp Quốc gia hoặc Quốc tế.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_3_2',
              title: 'Đạt giải trong các cuộc thi chính thức cấp Thành phố',
              maxPoints: 12,
              effort: 'longterm',
              hint: 'Giấy chứng nhận giải thưởng cấp Thành phố.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_3_3',
              title: 'Đạt giải trong các cuộc thi chính thức cấp Đại học',
              maxPoints: 10,
              effort: 'hard',
              hint: 'Giấy chứng nhận đạt giải cấp Đại học Bách khoa Hà Nội.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_3_4',
              title: 'Được khen thưởng bằng khen, huy chương tương đương cấp Bộ trở lên',
              maxPoints: 10,
              effort: 'longterm',
              hint: 'Quyết định khen thưởng từ cấp Bộ trở lên.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_3_5',
              title: 'Đạt thành tích trong NCKH sinh viên, cuộc thi khoa học kỹ thuật, sáng kiến cải tiến kỹ thuật khởi nghiệp do đơn vị Đại học/Trường/Khoa tổ chức',
              maxPoints: 8,
              effort: 'hard',
              hint: 'Giải thưởng hội nghị SV NCKH hoặc cuộc thi KHKT/khởi nghiệp cấp Trường/Khoa.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_3_6',
              title: 'Đạt danh hiệu "Sinh viên 5 tốt" từ cấp Đại học trở lên',
              maxPoints: 8,
              effort: 'longterm',
              hint: 'Giấy chứng nhận danh hiệu Sinh viên 5 tốt cấp Đại học/Thành phố/Trung ương.',
              defaultSampleScore: 0,
            },
            {
              id: 'c5_3_7',
              title: 'Có kết quả học tập và rèn luyện kỳ trước đó đạt mức xuất sắc (GPA ≥ 3.6, RL ≥ 90) trở lên.',
              maxPoints: 6,
              effort: 'longterm',
              requiresGpa: true,
              hint: 'Minh chứng bảng điểm kỳ trước đạt GPA ≥ 3.6 và ĐRL ≥ 90.',
              defaultSampleScore: 6,
            },
            {
              id: 'c5_3_8',
              title: 'Có kết quả học tập và rèn luyện kỳ trước đó đạt mức Giỏi (GPA ≥ 3.2, RL ≥ 80) trở lên.',
              maxPoints: 4,
              effort: 'longterm',
              requiresGpa: true,
              hint: 'Minh chứng bảng điểm kỳ trước đạt GPA ≥ 3.2 và ĐRL ≥ 80.',
              defaultSampleScore: 4,
            },
          ],
        },
      ],
    },
  ],
};

export function createSampleScores(rubric: RubricConfig): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const group of rubric.groups) {
    for (const sub of group.subGroups) {
      for (const item of sub.criteria) {
        scores[item.id] = item.defaultSampleScore ?? 0;
      }
    }
  }
  return scores;
}

export function createEmptyScores(rubric: RubricConfig): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const group of rubric.groups) {
    for (const sub of group.subGroups) {
      for (const item of sub.criteria) {
        scores[item.id] = 0;
      }
    }
  }
  return scores;
}
