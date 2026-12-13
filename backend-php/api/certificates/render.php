<?php
require_once __DIR__ . '/../../config/database.php';

verifyInternalBridgeAuth();

$certId = (int)($_GET['id'] ?? 0);
if ($certId <= 0) {
    jsonResponse(['error' => 'Valid certificate id is required'], 400);
}

$pdo = Database::mysql();
$stmt = $pdo->prepare(
    'SELECT c.*, u.full_name AS student_name, e.title AS examination_title,
            pc.name AS category_name, COALESCE(i.name, "RSR TECH Global Academy") AS institution_name
     FROM certificates c
     JOIN users u ON u.id = c.student_id
     JOIN examinations e ON e.id = c.examination_id
     JOIN programming_categories pc ON pc.id = c.category_id
     LEFT JOIN institutions i ON i.id = c.institution_id
     WHERE c.id = ? LIMIT 1'
);
$stmt->execute([$certId]);
$cert = $stmt->fetch();

if (!$cert) {
    jsonResponse(['error' => 'Certificate not found'], 404);
}

header('Content-Type: text/html; charset=utf-8');
$rsrLogoPath = __DIR__ . '/../../assets/rsr-technologies-logo.png';
$dsatmLogoPath = __DIR__ . '/../../assets/dsatm-crest.png';
$rsrLogoUri = file_exists($rsrLogoPath) ? 'data:image/png;base64,' . base64_encode((string)file_get_contents($rsrLogoPath)) : '';
$dsatmLogoUri = file_exists($dsatmLogoPath) ? 'data:image/png;base64,' . base64_encode((string)file_get_contents($dsatmLogoPath)) : '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Certificate <?= htmlspecialchars($cert['certificate_number']) ?></title>
<style>
  body { font-family: 'Georgia', serif; background: #f1f5f9; margin: 0; padding: 32px; display: flex; flex-direction: column; align-items: center; }
  .cert-frame { width: 920px; background: #ffffff; border: 14px solid #1e1b4b; padding: 48px; box-shadow: 0 24px 60px rgba(15,23,42,0.16); position: relative; text-align: center; }
  .cert-inner { border: 2px solid #8b5cf6; padding: 40px; }
  .badge { display: inline-block; padding: 6px 18px; border-radius: 999px; background: linear-gradient(135deg, #2563eb, #7c3aed); color: #fff; font-family: 'Segoe UI', sans-serif; font-size: 12px; letter-spacing: 2px; font-weight: 700; text-transform: uppercase; }
  h1 { font-size: 40px; color: #1e1b4b; margin: 18px 0 8px; }
  .subtitle { font-family: 'Segoe UI', sans-serif; color: #475569; font-size: 15px; margin-bottom: 28px; }
  .student { font-size: 36px; font-weight: bold; color: #2563eb; margin: 12px 0; border-bottom: 2px solid #e2e8f0; display: inline-block; padding: 0 36px 8px; }
  .details { font-family: 'Segoe UI', sans-serif; font-size: 16px; color: #334155; line-height: 1.7; max-width: 680px; margin: 18px auto 32px; }
  .footer-grid { display: flex; justify-content: space-between; margin-top: 40px; font-family: 'Segoe UI', sans-serif; font-size: 13px; color: #475569; text-align: left; border-top: 1px solid #e2e8f0; padding-top: 18px; }
  .actions { margin-top: 24px; }
  .btn { padding: 10px 22px; background: linear-gradient(135deg, #2563eb, #7c3aed); color: #fff; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; font-family: 'Segoe UI', sans-serif; }
  @media print { body { background: #fff; padding: 0; } .actions { display: none; } .cert-frame { box-shadow: none; } }
</style>
</head>
<body>
  <div class="cert-frame">
    <div class="cert-inner">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; gap: 16px;">
        <?php if ($rsrLogoUri): ?><img src="<?= $rsrLogoUri ?>" alt="RSR Technologies" style="height: 44px; width: auto; object-fit: contain;" /><?php endif; ?>
        <div class="badge">RSR TECH EXAM &bull; Verified Credential</div>
        <?php if ($dsatmLogoUri): ?><img src="<?= $dsatmLogoUri ?>" alt="DSATM" style="height: 52px; width: auto; object-fit: contain;" /><?php endif; ?>
      </div>
      <h1>Certificate of Achievement</h1>
      <div class="subtitle">Awarded by <?= htmlspecialchars($cert['institution_name']) ?></div>
      <div style="font-family: 'Segoe UI', sans-serif; color: #64748b; font-size: 14px;">This certifies that</div>
      <div class="student"><?= htmlspecialchars($cert['student_name']) ?></div>
      <div class="details">
        has successfully passed the <strong><?= htmlspecialchars($cert['examination_title']) ?></strong>
        in <strong><?= htmlspecialchars($cert['category_name']) ?></strong> with a score of
        <strong><?= htmlspecialchars((string)$cert['obtained_marks']) ?> / <?= htmlspecialchars((string)$cert['total_marks']) ?> (<?= htmlspecialchars((string)$cert['percentage']) ?>%)</strong>.
      </div>
      <div class="footer-grid">
        <div><strong>Certificate No:</strong> <?= htmlspecialchars($cert['certificate_number']) ?><br/><strong>Issued:</strong> <?= htmlspecialchars(substr((string)$cert['issued_at'], 0, 10)) ?></div>
        <div><strong>Verification ID:</strong> <?= htmlspecialchars($cert['verification_id']) ?><br/><strong>Issuer:</strong> RSR TECH Assessment Board</div>
      </div>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">Download / Print PDF Certificate</button>
  </div>
</body>
</html>
