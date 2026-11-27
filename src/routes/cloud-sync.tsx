/**
 * The Drive sync explainer + privacy/consent page (decision 70). Linked
 * from the connect dialog BEFORE the user consents, from Settings, and
 * from About — and it doubles as the privacy-policy URL the Google OAuth
 * consent screen asks for. Plain-language first, legal notes at the end.
 */
import { createFileRoute, Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, Cloud, FolderClosed, ShieldCheck } from 'lucide-react'
import { L } from '@/lib/lang'
import { FILE_NAME, FOLDER_NAME } from '@/lib/sync/constants'

export const Route = createFileRoute('/cloud-sync')({
  component: CloudSyncPage,
})

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  )
}

function CloudSyncPage() {
  return (
    <div className="max-w-2xl">
      <Link
        to="/settings"
        className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors duration-100 hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> {L('Settings', 'Cài đặt')}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <Cloud className="size-6 text-primary" />{' '}
        {L('Cloud Sync — How It Works & Privacy', 'Đồng bộ đám mây: Cách hoạt động & Quyền riêng tư')}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {L(
          <>
            Cloud sync is an <span className="font-medium text-foreground">optional</span>,
            off-by-default feature that stores your quiz progress in{' '}
            <span className="font-medium text-foreground">your own Google Drive</span> so
            you can continue on another browser or device. Until you connect it,
            nothing about your study data ever leaves this browser. This page is
            the full explanation of what connecting does — it is also the privacy
            notice you are consenting to when you click “Sign in with Google”.
          </>,
          <>
            Đồng bộ đám mây là tính năng <span className="font-medium text-foreground">tùy chọn</span>,
            mặc định tắt, giúp lưu tiến độ luyện tập vào{' '}
            <span className="font-medium text-foreground">Google Drive cá nhân của bạn</span> để
            tiếp tục học trên trình duyệt hoặc thiết bị khác. Trước khi bạn kết nối,
            không có dữ liệu học tập nào rời khỏi trình duyệt này. Trang này giải
            thích đầy đủ cách hoạt động và cũng là thông báo quyền riêng tư bạn
            đồng ý khi nhấn “Đăng nhập bằng Google”.
          </>,
        )}
      </p>

      <Section title={L('How syncing works', 'Cơ chế đồng bộ')}>
        <p>
          {L(
            "When you connect, you sign in with Google in a popup that goes directly from your browser to Google. The app then creates a folder in your Drive and keeps one small file in it (a few kilobytes of quiz statistics). After that, syncing is automatic: every time you finish a quiz session, and once each time you open the app, the file is updated in the background. You can also sync manually from Settings.",
            'Khi kết nối, bạn đăng nhập Google qua cửa sổ bật lên trực tiếp giữa trình duyệt và Google. Ứng dụng sẽ tạo một thư mục trong Drive và lưu một tệp nhỏ (vài kilobyte thống kê luyện tập). Sau đó, quá trình đồng bộ diễn ra tự động mỗi khi bạn hoàn thành phiên luyện tập và một lần mỗi khi mở ứng dụng. Bạn cũng có thể đồng bộ thủ công trong Cài đặt.',
          )}
        </p>
        <p>
          {L(
            "Syncing merges rather than overwrites: the app downloads the Drive copy, combines it with this browser's progress, and uploads the result — so practicing on two devices adds up instead of one erasing the other. When you connect a browser that already has a different history, you are asked first whether to use the Drive copy or start fresh; nothing syncs until you choose.",
            'Đồng bộ sẽ gộp dữ liệu chứ không ghi đè: ứng dụng tải bản trên Drive, kết hợp với tiến độ của trình duyệt hiện tại rồi tải lên, nên việc học trên hai thiết bị sẽ cộng dồn thay vì xóa lẫn nhau. Khi kết nối một trình duyệt đã có lịch sử khác, bạn sẽ được hỏi nên dùng bản trên Drive hay bắt đầu lại; dữ liệu chưa đồng bộ cho tới khi bạn chọn.',
          )}
        </p>
      </Section>

      <Section title={L('Where your data lives in Drive', 'Nơi lưu dữ liệu trên Drive')}>
        <p className="flex items-center gap-2">
          <FolderClosed className="size-4 shrink-0 text-primary" />
          <span>
            {L(
              <>
                <span className="font-medium text-foreground">
                  My Drive › {FOLDER_NAME} › {FILE_NAME}
                </span>{' '}
                — a normal, visible folder that belongs to you.
              </>,
              <>
                <span className="font-medium text-foreground">
                  My Drive › {FOLDER_NAME} › {FILE_NAME}
                </span>{' '}
                (thư mục hiển thị bình thường thuộc sở hữu của bạn).
              </>,
            )}
          </span>
        </p>
        <p className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            {L(
              <>
                <span className="font-medium text-foreground">
                  Please don&apos;t move, rename, edit, or delete this folder or
                  file.
                </span>{' '}
                The app finds your progress by that folder and file — tampering
                with them can make syncing fail or cause progress to be replaced
                or lost. If the file is deleted, the app recreates it from the
                current browser&apos;s progress on the next sync, which may not be
                the copy you wanted to keep.
              </>,
              <>
                <span className="font-medium text-foreground">
                  Vui lòng không di chuyển, đổi tên, chỉnh sửa hoặc xóa thư mục
                  hay tệp này.
                </span>{' '}
                Ứng dụng tìm tiến độ theo đúng thư mục và tệp đó, việc thay đổi có
                thể làm đồng bộ lỗi hoặc mất dữ liệu. Nếu tệp bị xóa, lần đồng bộ
                tiếp theo sẽ tạo lại từ tiến độ hiện tại của trình duyệt này, có
                thể không phải bản bạn muốn giữ.
              </>,
            )}
          </span>
        </p>
      </Section>

      <Section title={L('What the app can and cannot access', 'Phạm vi truy cập của ứng dụng')}>
        <p>
          {L(
            <>
              The app requests Google&apos;s narrowest Drive permission
              (<span className="font-medium text-foreground">drive.file</span>): it can
              only see and change{' '}
              <span className="font-medium text-foreground">
                files it created itself
              </span>{' '}
              — never your other Drive files, and it does not request your email
              address or profile. The sign-in token stays inside this browser
              only (so refreshes and restarts keep you signed in): it is never
              shared with other sites, expires within an hour on Google&apos;s
              side, and is revoked when you disconnect. After 24 hours without
              any syncing you are signed out automatically and asked to sign in
              again.
            </>,
            <>
              Ứng dụng chỉ xin quyền Drive hẹp nhất của Google
              (<span className="font-medium text-foreground">drive.file</span>): chỉ
              xem và sửa được{' '}
              <span className="font-medium text-foreground">
                các tệp do chính nó tạo ra
              </span>
              , không đụng tới tệp khác trên Drive và cũng không yêu cầu email
              hay hồ sơ của bạn. Token đăng nhập chỉ nằm trong trình duyệt này
              (để tải lại hoặc mở lại vẫn giữ phiên), không chia sẻ với trang
              khác, hết hạn sau khoảng một giờ phía Google và được thu hồi khi
              bạn ngắt kết nối. Sau 24 giờ không đồng bộ, ứng dụng sẽ tự đăng
              xuất và yêu cầu đăng nhập lại.
            </>,
          )}
        </p>
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
          <span>
            {L(
              'Everything happens between your browser and Google. Tori has no server and no database — it cannot see, collect, store, sell, or process your data, your identity, or your Google account. There is nothing on our side to breach.',
              'Mọi trao đổi chỉ diễn ra giữa trình duyệt của bạn và Google. Tori không có máy chủ và không có cơ sở dữ liệu, nên không thể xem, thu thập, lưu trữ, bán hay xử lý dữ liệu, danh tính hoặc tài khoản Google của bạn.',
            )}
          </span>
        </p>
      </Section>

      <Section title={L('What data is synced', 'Dữ liệu được đồng bộ')}>
        <p>
          {L(
            'Quiz statistics only: per-word answer counts, per-conjugation-form tallies, your recent session results (up to 100), and your streak. No personal information, no names, no free-form text, and no information about your Google account is ever written to the file.',
            'Chỉ có thống kê luyện tập: số lần trả lời theo từng từ, theo từng thể chia động từ, kết quả các phiên gần đây (tối đa 100) và chuỗi ngày học. Không có thông tin cá nhân, tên tuổi, văn bản tự do hay thông tin tài khoản Google nào được ghi vào tệp.',
          )}
        </p>
      </Section>

      <Section title={L('Your controls', 'Quyền kiểm soát của bạn')}>
        <p>
          {L(
            <>
              <span className="font-medium text-foreground">Disconnect</span> anytime in{' '}
              <Link to="/settings" className="text-primary underline-offset-2 hover:underline">
                Settings
              </Link>{' '}
              — the link is removed and the app&apos;s access token revoked; your
              progress stays in this browser and in your Drive. To remove the
              app&apos;s access from Google&apos;s side entirely, visit{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary underline-offset-2 hover:underline"
              >
                myaccount.google.com/permissions
              </a>
              . You may delete the {FOLDER_NAME} folder from Drive whenever you
              want (after disconnecting, to avoid it being recreated). Settings
              also offers file export/import, which works with or without cloud
              sync — keeping an exported backup is always a good idea.
            </>,
            <>
              Bạn có thể <span className="font-medium text-foreground">Ngắt kết nối</span> bất cứ lúc nào trong{' '}
              <Link to="/settings" className="text-primary underline-offset-2 hover:underline">
                Cài đặt
              </Link>
              : liên kết sẽ bị xóa và token truy cập được thu hồi, tiến độ vẫn
              còn trong trình duyệt này và trên Drive. Để gỡ hoàn toàn quyền truy
              cập từ phía Google, hãy vào{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary underline-offset-2 hover:underline"
              >
                myaccount.google.com/permissions
              </a>
              . Bạn có thể xóa thư mục {FOLDER_NAME} trên Drive bất kỳ lúc nào
              (sau khi ngắt kết nối để tránh bị tạo lại). Cài đặt cũng hỗ trợ xuất
              và nhập tệp sao lưu thủ công.
            </>,
          )}
        </p>
      </Section>

      <Section title={L('Disclaimers & legal notes', 'Miễn trừ trách nhiệm & lưu ý pháp lý')}>
        <p>
          {L(
            <>
              This feature — like the rest of Tori — is free
              software provided{' '}
              <span className="font-medium text-foreground">
                “as is” and “as available”, without warranty of any kind
              </span>
              , express or implied, including but not limited to fitness for a
              particular purpose and non-infringement. To the maximum extent
              permitted by applicable law, the authors and contributors accept no
              liability for any loss of data, loss of progress, or any direct,
              indirect, incidental, or consequential damages arising from use of
              the sync feature. Please keep exported backups of progress you care
              about.
            </>,
            <>
              Tính năng này, cũng như toàn bộ Tori, là phần mềm miễn phí được cung
              cấp{' '}
              <span className="font-medium text-foreground">
                “nguyên trạng” và “theo khả năng sẵn có”, không kèm bất kỳ bảo đảm
                nào
              </span>
              , dù rõ ràng hay ngụ ý. Trong phạm vi tối đa pháp luật cho phép, tác
              giả và cộng tác viên không chịu trách nhiệm về mất mát dữ liệu, mất
              tiến độ hay bất kỳ thiệt hại nào phát sinh từ việc sử dụng tính năng
              đồng bộ. Hãy lưu bản sao xuất tệp nếu tiến độ của bạn quan trọng.
            </>,
          )}
        </p>
        <p>
          {L(
            <>
              Google Drive and Google sign-in are services of Google LLC and are
              governed by{' '}
              <a
                href="https://policies.google.com/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                Google&apos;s Terms of Service
              </a>{' '}
              and{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                Privacy Policy
              </a>
              . Tori is an independent project and is not affiliated
              with, sponsored, or endorsed by Google. You are responsible for
              your own Google account, its security, and your Drive storage
              quota; Google may change or limit its services independently of
              this app.
            </>,
            <>
              Google Drive và Đăng nhập Google là dịch vụ của Google LLC và chịu sự
              điều chỉnh của{' '}
              <a
                href="https://policies.google.com/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                Điều khoản dịch vụ
              </a>{' '}
              và{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                Chính sách quyền riêng tư của Google
              </a>
              . Tori là dự án độc lập, không liên kết hay được Google tài trợ hoặc
              bảo chứng. Bạn tự chịu trách nhiệm về tài khoản Google, bảo mật và
              dung lượng Drive của mình.
            </>,
          )}
        </p>
        <p>
          {L(
            <>
              The sync code is open source (MIT licence) and can be audited in
              the{' '}
              <a
                href="https://github.com/stndaru/nihongo-mono/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                repository
              </a>
              . This page describes the feature&apos;s current behavior; if the
              behavior changes materially, this page will be updated to match.
              Data-source licences and credits are on the{' '}
              <Link to="/about" className="text-primary underline-offset-2 hover:underline">
                About page
              </Link>
              .
            </>,
            <>
              Mã nguồn đồng bộ là mã nguồn mở (giấy phép MIT) và có thể kiểm tra
              tại{' '}
              <a
                href="https://github.com/stndaru/nihongo-mono/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                kho mã nguồn
              </a>
              . Trang này mô tả hành vi hiện tại của tính năng và sẽ được cập nhật
              nếu có thay đổi đáng kể. Giấy phép nguồn dữ liệu xem tại{' '}
              <Link to="/about" className="text-primary underline-offset-2 hover:underline">
                trang Giới thiệu
              </Link>
              .
            </>,
          )}
        </p>
      </Section>
    </div>
  )
}
