<?php
declare(strict_types=1);
require __DIR__ . '/../api/email-banner.php';
$assertions = 0;
function check(bool $condition, string $label): void { global $assertions; $assertions++; if (!$condition) throw new RuntimeException($label); }
$banner = fn(string $date): string => email_banner_for(new DateTimeImmutable($date))[0];

// The 2027 Exclaimer schedule, first and last day of each range.
foreach ([
    '2026-12-27' => 'new-year', '2027-01-15' => 'new-year', '2027-01-16' => 'cyber-essentials-plus',
    '2027-01-22' => 'data-protection-day', '2027-01-28' => 'data-protection-day',
    '2027-02-02' => 'cyber-essentials-plus', '2027-02-03' => 'safer-internet-day', '2027-02-09' => 'safer-internet-day',
    '2027-02-22' => 'st-davids-day', '2027-03-01' => 'st-davids-day',
    '2027-03-24' => 'world-backup-day', '2027-03-31' => 'world-backup-day',
    '2027-04-01' => 'spring', '2027-04-16' => 'spring', '2027-04-17' => 'st-georges-day', '2027-04-23' => 'st-georges-day',
    '2027-04-29' => 'spring', '2027-04-30' => 'world-password-day', '2027-05-06' => 'world-password-day',
    '2027-05-07' => 'spring', '2027-05-15' => 'spring', '2027-05-16' => 'cyber-essentials-plus',
    '2027-07-01' => 'summer', '2027-08-31' => 'summer', '2027-09-01' => 'autumn', '2027-09-30' => 'autumn',
    '2027-10-01' => 'cyber-security-awareness-month', '2027-10-20' => 'cyber-security-awareness-month',
    '2027-10-21' => 'halloween', '2027-10-31' => 'halloween', '2027-11-01' => 'cyber-essentials-plus',
    '2027-12-01' => 'christmas', '2027-12-26' => 'christmas', '2027-12-27' => 'new-year', '2027-12-31' => 'new-year',
] as $date => $expected) check($banner($date) === $expected, "$date shows $expected");

// Moving days follow their rule in later years: 8 February and 4 May 2028.
check($banner('2028-02-01') === 'cyber-essentials-plus' && $banner('2028-02-02') === 'safer-internet-day' && $banner('2028-02-08') === 'safer-internet-day', 'Safer Internet Day 2028');
check($banner('2028-04-27') === 'spring' && $banner('2028-04-28') === 'world-password-day' && $banner('2028-05-04') === 'world-password-day' && $banner('2028-05-05') === 'spring', 'World Password Day 2028');

// Every banner file the schedule names is shipped.
foreach (array_merge([EMAIL_BANNER_DEFAULT], email_banner_ranges(2027)) as [$slug]) {
    check(is_file(__DIR__ . "/../../public/email/banners/$slug.png"), "$slug.png exists");
}

// HTTP: UK local date, redirect targets, methods and exact paths.
$at = fn(string $utc): callable => fn(): float => (float) strtotime($utc);
[$status, $headers, $body] = email_banner_http('GET', '/email/banner.png?v=1', $at('2027-06-30T23:30:00Z'));
check($status === 302 && $headers['Location'] === 'https://fresh-tech.uk/email/banners/summer.png' && $body === '', 'UK midnight in summer time');
check($headers['Cache-Control'] === 'no-store', 'redirect is not cached');
[$status, $headers] = email_banner_http('HEAD', '/email/banner-link', $at('2027-10-25T12:00:00Z'));
check($status === 302 && $headers['Location'] === 'https://fresh-tech.uk/email-security-guide', 'link follows the banner');
check(email_banner_http('GET', '/email/banner-link', $at('2027-06-01T12:00:00Z'))[1]['Location'] === 'https://fresh-tech.uk/blog/cyber-essentials-plus-what-it-proves', 'default link');
check(email_banner_http('POST', '/email/banner.png', $at('2027-06-01T12:00:00Z'))[0] === 405, 'method rejection');
foreach (['/email/banner.png/', '/email/banners/summer.png', '/server/api/email-banner.php', '/email/banner'] as $path) {
    check(email_banner_http('GET', $path, $at('2027-06-01T12:00:00Z'))[0] === 404, "exact path $path");
}
echo "$assertions email banner PHP assertions passed\n";
