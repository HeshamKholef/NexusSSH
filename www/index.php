<?php
/**
 * NexusSSH Official Production Landing Page
 * HotShells WSP Infrastructure
 */
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%233195ff' stroke-width='2.2'%3E%3Cpolyline points='4 17 10 11 4 5'%3E%3C/polyline%3E%3Cline x1='12' y1='19' x2='20' y2='19'%3E%3C/line%3E%3C/svg%3E">
  <title>NexusSSH — Next-Gen Private SSH & SFTP Desktop Client | Official HotShells Presentation</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #060b17;
      --bg-card: rgba(13, 22, 42, 0.75);
      --bg-card-hover: rgba(18, 30, 58, 0.88);
      --border-card: rgba(49, 149, 255, 0.16);
      --border-card-hover: rgba(70, 187, 255, 0.45);
      --brand-blue: #3195ff;
      --brand-deep: #0a5dd3;
      --brand-sky: #46bbff;
      --brand-cyan: #00f0ff;
      --brand-green: #65d692;
      --brand-purple: #8b5cf6;
      --brand-violet: #a855f7;
      --brand-amber: #f59e0b;
      --brand-rose: #f43f5e;
      --text-main: #ffffff;
      --text-muted: #94a8c9;
      --text-sub: #64748b;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html, body {
      overflow-x: hidden;
      max-width: 100vw;
      width: 100%;
      scroll-behavior: smooth;
    }

    body {
      background-color: var(--bg);
      color: var(--text-main);
      font-family: 'Plus Jakarta Sans', 'Montserrat', sans-serif;
      line-height: 1.6;
      selection-background-color: var(--brand-blue);
    }

    img {
      max-width: 100%;
      height: auto;
    }

    /* Ambient Lighting Background */
    .ambient-glow {
      position: fixed;
      border-radius: 50%;
      filter: blur(140px);
      z-index: -1;
      pointer-events: none;
    }
    .glow-1 {
      top: -120px;
      left: 15%;
      width: 650px;
      height: 650px;
      background: radial-gradient(circle, rgba(49, 149, 255, 0.22), transparent 70%);
    }
    .glow-2 {
      top: 35%;
      right: -100px;
      width: 700px;
      height: 700px;
      background: radial-gradient(circle, rgba(10, 93, 211, 0.25), transparent 70%);
    }
    .glow-3 {
      bottom: -150px;
      left: 25%;
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, rgba(101, 214, 146, 0.15), transparent 70%);
    }

    /* Top Sticky Navigation */
    header {
      position: sticky;
      top: 0;
      z-index: 100;
      backdrop-filter: blur(22px);
      background: rgba(6, 11, 23, 0.88);
      border-bottom: 1px solid var(--border-card);
      padding: 14px 36px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .brand-link {
      display: flex;
      align-items: center;
      gap: 14px;
      text-decoration: none;
    }

    .brand-icon {
      width: 40px;
      height: 40px;
      border-radius: 11px;
      background: linear-gradient(135deg, #0a5dd3, #3195ff);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 20px rgba(49, 149, 255, 0.5);
    }

    .brand-title h1 {
      font-size: 1.35rem;
      font-weight: 800;
      letter-spacing: -0.5px;
      background: linear-gradient(135deg, #ffffff 10%, #46bbff 60%, #3195ff 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      line-height: 1.1;
    }

    .brand-title span {
      font-size: 0.7rem;
      color: var(--brand-green);
      letter-spacing: 0.6px;
      text-transform: uppercase;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .nav-links {
      display: flex;
      align-items: center;
      gap: 24px;
    }

    @media (max-width: 960px) {
      .nav-links {
        display: none;
      }
    }

    .nav-link {
      color: var(--text-muted);
      text-decoration: none;
      font-size: 0.88rem;
      font-weight: 600;
      transition: color 0.2s;
    }
    .nav-link:hover {
      color: #46bbff;
    }

    .nav-right {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    /* Buttons */
    .btn {
      padding: 10px 22px;
      border-radius: 12px;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      border: 1px solid transparent;
      outline: none;
    }

    .btn-nav-download {
      background: linear-gradient(135deg, #0a5dd3, #3195ff);
      color: #ffffff;
      font-weight: 700;
      box-shadow: 0 4px 18px rgba(49, 149, 255, 0.45);
      border: 1px solid rgba(70, 187, 255, 0.4);
    }
    .btn-nav-download:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 25px rgba(49, 149, 255, 0.65);
      background: linear-gradient(135deg, #1886eb, #46bbff);
    }

    /* CONTAINER */
    .container {
      max-width: 1260px;
      margin: 0 auto;
      padding: 40px 24px 100px;
    }

    /* HERO SECTION */
    .hero {
      text-align: center;
      padding: 60px 0 40px;
      position: relative;
    }

    .hero-badge-wrap {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 7px 18px;
      border-radius: 50px;
      background: rgba(49, 149, 255, 0.08);
      border: 1px solid rgba(49, 149, 255, 0.28);
      color: #46bbff;
      font-size: 0.82rem;
      font-weight: 700;
      font-family: 'JetBrains Mono', monospace;
      margin-bottom: 26px;
      box-shadow: 0 0 25px rgba(49, 149, 255, 0.15);
    }

    .pulse-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #65d692;
      box-shadow: 0 0 10px #65d692;
      animation: pulse 1.8s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.85); }
    }

    .hero h1 {
      font-size: clamp(2.6rem, 5.5vw, 4.4rem);
      font-weight: 900;
      line-height: 1.12;
      letter-spacing: -1.5px;
      margin-bottom: 22px;
      font-family: 'Montserrat', sans-serif;
    }

    .gradient-title {
      background: linear-gradient(135deg, #ffffff 10%, #60a5fa 45%, #3195ff 75%, #65d692 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .hero p.lead-text {
      font-size: clamp(1.08rem, 2vw, 1.3rem);
      color: var(--text-muted);
      max-width: 800px;
      margin: 0 auto 38px;
      font-weight: 400;
      line-height: 1.65;
    }

    /* ===================================================
       THE SUPER DOWNLOAD BUTTON (THE SHOWSTOPPER)
    =================================================== */
    .download-cta-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin-left: auto;
      margin-right: auto;
      margin-top: 10px;
      margin-bottom: 45px;
      max-width: 880px;
      width: 100%;
      text-align: left;
    }

    .download-platforms-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      width: 100%;
    }

    @media (max-width: 768px) {
      .download-platforms-row {
        grid-template-columns: 1fr;
        gap: 12px;
      }
    }

    .platform-label {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      font-size: 0.76rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 10px;
      font-family: 'JetBrains Mono', monospace;
    }
    .platform-label.windows { color: #46bbff; }
    .platform-label.linux { color: #f59e0b; }

    .platform-label .os-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }
    .platform-label.windows .os-dot { background: #46bbff; box-shadow: 0 0 8px rgba(70,187,255,0.6); }
    .platform-label.linux .os-dot { background: #f59e0b; box-shadow: 0 0 8px rgba(245,158,11,0.6); }

    .super-download-btn {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 18px;
      width: 100%;
      padding: 20px 28px;
      background: linear-gradient(135deg, #094bb3 0%, #1573eb 50%, #3195ff 100%);
      border-radius: 20px;
      text-decoration: none;
      color: #ffffff;
      box-shadow: 0 15px 45px rgba(10, 93, 211, 0.5), 0 0 70px rgba(49, 149, 255, 0.4), inset 0 1px 2px rgba(255, 255, 255, 0.4);
      border: 2px solid rgba(70, 187, 255, 0.55);
      transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      cursor: pointer;
      overflow: hidden;
    }

    .super-download-btn.linux-btn {
      background: linear-gradient(135deg, #7c3d00 0%, #b45309 50%, #d97706 100%);
      box-shadow: 0 15px 45px rgba(180, 83, 9, 0.45), 0 0 70px rgba(245, 158, 11, 0.3), inset 0 1px 2px rgba(255, 255, 255, 0.35);
      border: 2px solid rgba(245, 158, 11, 0.55);
    }

    .super-download-btn.linux-btn:hover {
      background: linear-gradient(135deg, #92400e 0%, #d97706 50%, #f59e0b 100%);
      box-shadow: 0 25px 65px rgba(180, 83, 9, 0.65), 0 0 90px rgba(245, 158, 11, 0.5), inset 0 1px 3px rgba(255, 255, 255, 0.5);
      border-color: #65d692;
    }

    .super-download-btn.linux-btn:hover .btn-arrow-badge {
      background: #f59e0b;
      color: #060b17;
      border-color: #f59e0b;
    }
    .super-download-btn.linux-btn:hover .btn-arrow-badge svg {
      stroke: #060b17;
    }

    .super-download-btn::before {
      content: '';
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.25), transparent 60%);
      opacity: 0;
      transition: opacity 0.4s;
      pointer-events: none;
    }

    .super-download-btn:hover {
      transform: translateY(-5px) scale(1.015);
      box-shadow: 0 25px 65px rgba(10, 93, 211, 0.7), 0 0 90px rgba(70, 187, 255, 0.65), inset 0 1px 3px rgba(255, 255, 255, 0.6);
      background: linear-gradient(135deg, #0d5ee0 0%, #1e87f8 50%, #46bbff 100%);
      border-color: #65d692;
    }
    .super-download-btn:hover::before {
      opacity: 1;
    }

    .super-download-btn:active {
      transform: translateY(-2px) scale(0.99);
    }

    .btn-icon-cluster {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 62px;
      height: 62px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.3);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
      flex-shrink: 0;
    }

    .btn-text-content {
      text-align: left;
      flex-grow: 1;
      min-width: 0;
    }

    .btn-action-label {
      font-size: clamp(1.05rem, 2.2vw, 1.45rem);
      font-weight: 900;
      letter-spacing: -0.5px;
      color: #ffffff;
      line-height: 1.25;
      white-space: normal;
      text-wrap: balance;
      word-break: break-word;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    }

    .btn-sub-caption {
      font-size: clamp(0.74rem, 1.15vw, 0.84rem);
      color: rgba(255, 255, 255, 0.9);
      font-weight: 500;
      margin-top: 5px;
      display: flex;
      align-items: center;
      gap: 10px;
      white-space: nowrap;
      flex-wrap: nowrap;
      font-family: 'JetBrains Mono', monospace;
    }

    .btn-sub-caption span {
      white-space: nowrap;
      display: inline-block;
    }

    .btn-sub-caption span.sep {
      color: rgba(255, 255, 255, 0.4);
    }

    .btn-sub-caption span.chip {
      background: rgba(0, 0, 0, 0.3);
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 0.76rem;
      color: #65d692;
      border: 1px solid rgba(101, 214, 146, 0.35);
      white-space: nowrap;
      display: inline-block;
    }

    .btn-arrow-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.25);
      flex-shrink: 0;
      transition: transform 0.3s;
    }
    .super-download-btn:hover .btn-arrow-badge {
      transform: translateY(3px);
      background: #65d692;
      color: #060b17;
      border-color: #65d692;
    }
    .super-download-btn:hover .btn-arrow-badge svg {
      stroke: #060b17;
    }

    /* Trust indicators under hero button */
    .trust-badges {
      display: flex;
      justify-content: center;
      gap: 18px;
      margin-top: 18px;
      flex-wrap: wrap;
    }

    .trust-pill {
      font-size: 0.78rem;
      color: var(--text-muted);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }
    .trust-pill svg {
      color: #65d692;
    }

    /* HERO SHOWCASE PREVIEW */
    .hero-showcase {
      margin-top: 40px;
      position: relative;
    }

    .window-frame {
      background: #0b1426;
      border: 1px solid rgba(49, 149, 255, 0.35);
      border-radius: 20px;
      overflow: hidden;
      box-shadow: 0 30px 100px rgba(0, 0, 0, 0.9), 0 0 60px rgba(49, 149, 255, 0.25);
      position: relative;
    }

    .window-topbar {
      background: #0f1c34;
      padding: 14px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(49, 149, 255, 0.18);
    }

    .window-dots {
      display: flex;
      gap: 8px;
    }
    .w-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }
    .w-red { background: #ff5f56; }
    .w-yellow { background: #ffbd2e; }
    .w-green { background: #27c93f; }

    .window-tabs-preview {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(6, 11, 23, 0.6);
      padding: 5px 14px;
      border-radius: 8px;
      border: 1px solid rgba(49, 149, 255, 0.2);
      font-size: 0.78rem;
      font-family: 'JetBrains Mono', monospace;
      color: #46bbff;
    }

    .showcase-image-wrap {
      position: relative;
      background: #060b17;
      cursor: zoom-in;
    }

    .showcase-image-wrap img {
      width: 100%;
      height: auto;
      display: block;
      transition: transform 0.4s ease;
    }

    .showcase-image-wrap:hover img {
      transform: scale(1.008);
    }

    /* Floating callouts over showcase image */
    .callout-badge {
      position: absolute;
      background: rgba(13, 22, 42, 0.92);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(70, 187, 255, 0.4);
      padding: 8px 14px;
      border-radius: 10px;
      font-size: 0.78rem;
      font-weight: 700;
      color: #ffffff;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.7), 0 0 20px rgba(49, 149, 255, 0.3);
      display: flex;
      align-items: center;
      gap: 8px;
      pointer-events: none;
      z-index: 10;
    }
    .callout-1 {
      top: 18px;
      left: 20px;
    }
    .callout-2 {
      bottom: 24px;
      right: 24px;
    }
    .callout-3 {
      top: 18px;
      right: 24px;
    }

    /* ===================================================
       INTERACTIVE SCREENSHOTS GALLERY (TABS & MODALS)
    =================================================== */
    .section-header {
      text-align: center;
      margin: 80px 0 35px;
    }

    .section-title {
      font-size: clamp(2rem, 4vw, 2.7rem);
      font-weight: 800;
      letter-spacing: -1px;
      margin-bottom: 12px;
      font-family: 'Montserrat', sans-serif;
    }

    .section-subtitle {
      color: var(--text-muted);
      font-size: 1.05rem;
      max-width: 680px;
      margin: 0 auto;
    }

    .gallery-nav {
      display: flex;
      justify-content: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 35px;
    }

    .gallery-tab-btn {
      padding: 12px 22px;
      border-radius: 14px;
      background: var(--bg-card);
      border: 1px solid var(--border-card);
      color: var(--text-muted);
      font-weight: 700;
      font-size: 0.9rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: all 0.25s;
    }
    .gallery-tab-btn:hover {
      background: var(--bg-card-hover);
      color: #fff;
      border-color: rgba(70, 187, 255, 0.4);
    }
    .gallery-tab-btn.active {
      background: linear-gradient(135deg, rgba(10, 93, 211, 0.4), rgba(49, 149, 255, 0.2));
      border-color: #3195ff;
      color: #ffffff;
      box-shadow: 0 6px 20px rgba(49, 149, 255, 0.35);
    }

    .gallery-panel {
      display: none;
      animation: fadeIn 0.4s ease forwards;
    }
    .gallery-panel.active {
      display: block;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .gallery-showcase-card {
      background: var(--bg-card);
      border: 1px solid var(--border-card);
      border-radius: 22px;
      overflow: hidden;
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(16px);
      align-items: center;
    }

    @media (max-width: 992px) {
      .gallery-showcase-card {
        grid-template-columns: 1fr;
      }
    }

    .gallery-image-side {
      position: relative;
      background: #040813;
      padding: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-right: 1px solid var(--border-card);
      cursor: pointer;
    }

    .gallery-image-side img {
      width: 100%;
      border-radius: 14px;
      box-shadow: 0 15px 40px rgba(0, 0, 0, 0.7);
      border: 1px solid rgba(49, 149, 255, 0.25);
      transition: transform 0.3s ease, border-color 0.3s;
    }

    .gallery-image-side:hover img {
      transform: scale(1.015);
      border-color: #46bbff;
    }

    .zoom-hint {
      position: absolute;
      bottom: 34px;
      right: 34px;
      background: rgba(6, 11, 23, 0.85);
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      font-size: 0.75rem;
      color: #cbd5e1;
      display: flex;
      align-items: center;
      gap: 6px;
      pointer-events: none;
    }

    .gallery-info-side {
      padding: 40px 36px;
    }

    .panel-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 0.76rem;
      font-weight: 700;
      color: #65d692;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      margin-bottom: 14px;
      font-family: 'JetBrains Mono', monospace;
    }

    .gallery-info-side h3 {
      font-size: 1.85rem;
      font-weight: 800;
      letter-spacing: -0.5px;
      margin-bottom: 16px;
      line-height: 1.25;
    }

    .gallery-info-side p.desc {
      color: var(--text-muted);
      font-size: 0.98rem;
      line-height: 1.65;
      margin-bottom: 24px;
    }

    .feature-points-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .feature-point-item {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      font-size: 0.92rem;
      color: #cbd5e1;
      line-height: 1.5;
    }

    .point-icon {
      width: 24px;
      height: 24px;
      border-radius: 7px;
      background: rgba(49, 149, 255, 0.15);
      color: #46bbff;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 2px;
      font-size: 0.8rem;
    }

    /* Multi image gallery grid for profiles & keys */
    .split-image-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      width: 100%;
    }

    /* ===================================================
       FEATURES GRID SECTION
    =================================================== */
    .features-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 24px;
      margin: 40px 0 80px;
    }

    .feature-card {
      background: var(--bg-card);
      border: 1px solid var(--border-card);
      border-radius: 20px;
      padding: 34px 30px;
      backdrop-filter: blur(16px);
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      position: relative;
    }
    .feature-card:hover {
      transform: translateY(-5px);
      border-color: var(--border-card-hover);
      box-shadow: 0 16px 45px rgba(0, 0, 0, 0.6), 0 0 30px rgba(49, 149, 255, 0.18);
    }

    .feature-icon-box {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 22px;
      font-size: 1.6rem;
    }

    .box-blue { background: rgba(49, 149, 255, 0.15); border: 1px solid rgba(49, 149, 255, 0.35); color: #46bbff; }
    .box-emerald { background: rgba(101, 214, 146, 0.15); border: 1px solid rgba(101, 214, 146, 0.35); color: #65d692; }
    .box-purple { background: rgba(139, 92, 246, 0.15); border: 1px solid rgba(139, 92, 246, 0.35); color: #a855f7; }
    .box-amber { background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.35); color: #f59e0b; }
    .box-rose { background: rgba(244, 63, 94, 0.15); border: 1px solid rgba(244, 63, 94, 0.35); color: #f43f5e; }
    .box-cyan { background: rgba(0, 240, 255, 0.15); border: 1px solid rgba(0, 240, 255, 0.35); color: #00f0ff; }

    .feature-card h3 {
      font-size: 1.35rem;
      font-weight: 700;
      margin-bottom: 12px;
      letter-spacing: -0.3px;
    }

    .feature-card p {
      color: var(--text-muted);
      font-size: 0.94rem;
      line-height: 1.65;
    }

    .feature-tag-list {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 20px;
    }

    .tag-badge {
      font-size: 0.72rem;
      padding: 4px 10px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
      font-weight: 600;
      font-family: 'JetBrains Mono', monospace;
    }

    /* ===================================================
       14 OP THEMES GRID
    =================================================== */
    .themes-container {
      background: var(--bg-card);
      border: 1px solid var(--border-card);
      border-radius: 22px;
      padding: 40px;
      margin: 40px 0 80px;
    }

    .theme-swatches-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 16px;
      margin-top: 30px;
    }

    .theme-swatch-card {
      background: rgba(6, 11, 23, 0.7);
      border: 1px solid rgba(49, 149, 255, 0.2);
      border-radius: 12px;
      padding: 14px;
      transition: all 0.2s;
    }
    .theme-swatch-card:hover {
      border-color: #46bbff;
      transform: translateY(-3px);
    }

    .swatch-dots {
      display: flex;
      gap: 6px;
      margin-bottom: 10px;
    }
    .s-dot {
      width: 14px;
      height: 14px;
      border-radius: 50%;
    }

    .swatch-name {
      font-size: 0.85rem;
      font-weight: 700;
      color: #fff;
    }

    .swatch-tag {
      font-size: 0.7rem;
      color: var(--text-muted);
      font-family: 'JetBrains Mono', monospace;
      margin-top: 2px;
    }

    /* ===================================================
       COMPARISON TABLE
    =================================================== */
    .comparison-wrapper {
      background: var(--bg-card);
      border: 1px solid var(--border-card);
      border-radius: 22px;
      overflow: hidden;
      margin: 40px 0 80px;
    }

    .table-responsive {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.92rem;
    }

    th, td {
      padding: 18px 24px;
      border-bottom: 1px solid rgba(49, 149, 255, 0.12);
    }

    th {
      background: rgba(10, 20, 40, 0.9);
      color: #cbd5e1;
      font-weight: 700;
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: 0.6px;
    }

    th.col-nexus, td.col-nexus {
      background: rgba(49, 149, 255, 0.08);
      border-left: 2px solid #3195ff;
      border-right: 2px solid #3195ff;
    }

    th.col-nexus {
      color: #46bbff;
      font-size: 1rem;
      font-weight: 800;
    }

    .check-ok {
      color: #65d692;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .check-bad {
      color: #f43f5e;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* ===================================================
       BOTTOM DEDICATED DOWNLOAD MEGA SECTION
    =================================================== */
    .mega-download-card {
      background: linear-gradient(135deg, rgba(10, 93, 211, 0.35) 0%, rgba(6, 11, 23, 0.9) 50%, rgba(101, 214, 146, 0.15) 100%);
      border: 2px solid rgba(70, 187, 255, 0.45);
      border-radius: 28px;
      padding: 60px 40px;
      text-align: center;
      box-shadow: 0 25px 80px rgba(0, 0, 0, 0.85), 0 0 70px rgba(49, 149, 255, 0.3);
      position: relative;
      margin-top: 60px;
    }

    .mega-download-card h2 {
      font-size: clamp(2.2rem, 4.5vw, 3.2rem);
      font-weight: 900;
      letter-spacing: -1px;
      margin-bottom: 16px;
    }

    .mega-download-card p.mega-lead {
      color: #cbd5e1;
      font-size: 1.15rem;
      max-width: 720px;
      margin: 0 auto 36px;
    }

    .mega-btn-wrap {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      max-width: 900px;
      margin: 0 auto 28px;
    }

    @media (max-width: 768px) {
      .mega-btn-wrap {
        grid-template-columns: 1fr;
        gap: 12px;
      }
    }

    .specs-grid {
      display: flex;
      justify-content: center;
      gap: 28px;
      flex-wrap: wrap;
      margin-top: 30px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.82rem;
      color: var(--text-muted);
    }

    .spec-item {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .spec-item strong {
      color: #fff;
    }

    /* ===================================================
       FLOATING STICKY DOWNLOAD DOCK (NEVER MISSED)
    =================================================== */
    .sticky-download-dock {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%) translateY(120px);
      opacity: 0;
      pointer-events: none;
      z-index: 99;
      background: rgba(10, 18, 36, 0.94);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(70, 187, 255, 0.4);
      border-radius: 50px;
      padding: 10px 14px 10px 22px;
      display: flex;
      align-items: center;
      gap: 18px;
      box-shadow: 0 15px 45px rgba(0, 0, 0, 0.85), 0 0 40px rgba(49, 149, 255, 0.4);
      transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      max-width: 92vw;
    }

    .sticky-download-dock.dock-visible {
      transform: translateX(-50%) translateY(0);
      opacity: 1;
      pointer-events: auto;
    }

    .dock-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .dock-logo {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: linear-gradient(135deg, #0a5dd3, #3195ff);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .dock-text {
      text-align: left;
    }
    .dock-text .dock-title {
      font-size: 0.88rem;
      font-weight: 800;
      color: #fff;
      line-height: 1.2;
    }
    .dock-text .dock-sub {
      font-size: 0.72rem;
      color: #65d692;
      font-weight: 600;
      font-family: 'JetBrains Mono', monospace;
    }

    .dock-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .dock-btn {
      padding: 8px 16px;
      border-radius: 50px;
      background: linear-gradient(135deg, #0a5dd3, #3195ff);
      color: #ffffff;
      font-weight: 800;
      font-size: 0.8rem;
      text-decoration: none;
      display: flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 4px 20px rgba(49, 149, 255, 0.5);
      border: 1px solid rgba(255, 255, 255, 0.3);
      transition: all 0.2s;
      white-space: nowrap;
    }
    .dock-btn:hover {
      background: linear-gradient(135deg, #1886eb, #46bbff);
      transform: scale(1.04);
      box-shadow: 0 6px 28px rgba(49, 149, 255, 0.75);
    }

    .dock-btn.dock-btn-linux {
      background: linear-gradient(135deg, #b45309, #d97706);
      box-shadow: 0 4px 20px rgba(180, 83, 9, 0.5);
    }
    .dock-btn.dock-btn-linux:hover {
      background: linear-gradient(135deg, #d97706, #f59e0b);
      box-shadow: 0 6px 28px rgba(245, 158, 11, 0.75);
    }

    .dock-dismiss-btn {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.18);
      color: var(--text-muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.15rem;
      line-height: 1;
      transition: all 0.2s;
      padding: 0;
      flex-shrink: 0;
    }
    .dock-dismiss-btn:hover {
      background: rgba(244, 63, 94, 0.3);
      border-color: rgba(244, 63, 94, 0.6);
      color: #fff;
    }

    /* LIGHTBOX MODAL */
    .lightbox-modal {
      position: fixed;
      inset: 0;
      background: rgba(4, 7, 15, 0.95);
      backdrop-filter: blur(25px);
      z-index: 1000;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 30px;
    }
    .lightbox-modal.active {
      display: flex;
    }

    .lightbox-content {
      position: relative;
      max-width: 95vw;
      max-height: 90vh;
    }

    .lightbox-content img {
      max-width: 100%;
      max-height: 85vh;
      border-radius: 14px;
      border: 2px solid rgba(70, 187, 255, 0.5);
      box-shadow: 0 20px 80px rgba(0, 0, 0, 0.95);
    }

    .lightbox-close {
      position: absolute;
      top: -45px;
      right: 0;
      color: #ffffff;
      font-size: 2rem;
      cursor: pointer;
      background: none;
      border: none;
      padding: 5px;
    }

    /* FOOTER */
    footer {
      border-top: 1px solid var(--border-card);
      padding: 40px 24px 100px;
      text-align: center;
      color: var(--text-muted);
      font-size: 0.88rem;
    }
    footer a {
      color: #46bbff;
      text-decoration: none;
      font-weight: 600;
    }
    footer a:hover {
      text-decoration: underline;
    }

    /* RESPONSIVE HELPERS & ATOMS */
    .nav-dl-text-short {
      display: none;
    }

    .table-scroll-hint {
      display: none;
      align-items: center;
      justify-content: center;
      gap: 8px;
      color: var(--brand-sky);
      font-size: 0.76rem;
      font-family: 'JetBrains Mono', monospace;
      margin-bottom: 12px;
      animation: pulseHint 2.2s infinite ease-in-out;
    }
    @keyframes pulseHint {
      0%, 100% { opacity: 0.65; }
      50% { opacity: 1; }
    }

    .security-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 20px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.85rem;
    }

    .security-spec-card {
      background: rgba(6, 11, 23, 0.7);
      padding: 20px;
      border-radius: 12px;
      border: 1px solid rgba(49, 149, 255, 0.2);
    }

    /* ===================================================
       COMPREHENSIVE RESPONSIVE DESIGN (TABLET & MOBILE)
    =================================================== */

    /* Tablet & Medium Screens */
    @media (max-width: 1024px) {
      header {
        padding: 12px 24px;
      }
      .container {
        padding: 30px 20px 90px;
      }
      .hero {
        padding: 45px 0 30px;
      }
      .hero h1 {
        font-size: clamp(2.1rem, 4.8vw, 3.4rem);
      }
    }

    /* Small Tablets & Mobile Landscape */
    @media (max-width: 860px) {
      .gallery-nav {
        display: flex;
        flex-wrap: nowrap;
        overflow-x: auto;
        justify-content: flex-start;
        padding: 4px 2px 14px;
        gap: 8px;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }
      .gallery-nav::-webkit-scrollbar {
        display: none;
      }
      .gallery-tab-btn {
        flex: 0 0 auto;
        padding: 10px 16px;
        font-size: 0.82rem;
        white-space: nowrap;
        border-radius: 12px;
      }
      .table-scroll-hint {
        display: flex;
      }
      table {
        min-width: 600px;
      }
    }

    /* Mobile Phones & Portrait Devices */
    @media (max-width: 640px) {
      header {
        padding: 10px 14px;
      }
      .brand-icon {
        width: 34px;
        height: 34px;
        border-radius: 9px;
      }
      .brand-title h1 {
        font-size: 1.15rem;
      }
      .brand-title span {
        font-size: 0.62rem;
      }
      .btn-secondary-hotshells {
        display: none !important;
      }
      .nav-dl-text-full {
        display: none !important;
      }
      .nav-dl-text-short {
        display: inline !important;
      }
      .btn-nav-download {
        padding: 8px 14px !important;
        font-size: 0.8rem !important;
        border-radius: 10px !important;
        gap: 6px !important;
      }

      .container {
        padding: 18px 14px 110px;
      }

      .hero {
        padding: 22px 0 16px;
      }
      .hero-badge-wrap {
        font-size: 0.72rem;
        padding: 6px 12px;
        gap: 6px;
        line-height: 1.35;
        max-width: 100%;
        margin-bottom: 18px;
      }
      .hero h1 {
        font-size: clamp(1.65rem, 6.8vw, 2.3rem);
        letter-spacing: -0.6px;
        line-height: 1.22;
        margin-bottom: 16px;
      }
      br.desktop-break {
        display: none;
      }
      .hero p.lead-text {
        font-size: 0.92rem;
        line-height: 1.6;
        margin-bottom: 22px;
        padding: 0 4px;
      }

      /* SUPER DOWNLOAD BUTTON (MOBILE FIX) */
      .download-cta-block {
        margin: 6px auto 35px;
        padding: 0 !important;
      }
      .download-platforms-row {
        grid-template-columns: 1fr !important;
        gap: 12px !important;
      }
      .platform-label {
        font-size: 0.68rem !important;
        margin-bottom: 8px !important;
      }
      .super-download-btn {
        padding: 14px 14px !important;
        gap: 12px !important;
        border-radius: 16px !important;
        width: 100% !important;
      }
      .btn-icon-cluster {
        width: 44px !important;
        height: 44px !important;
        border-radius: 12px !important;
      }
      .btn-icon-cluster svg {
        width: 22px !important;
        height: 22px !important;
      }
      .btn-action-label {
        font-size: clamp(0.88rem, 3.8vw, 1.1rem) !important;
        line-height: 1.25 !important;
        white-space: normal !important;
        text-wrap: balance !important;
      }
      .btn-sub-caption {
        flex-wrap: wrap !important;
        gap: 5px 6px !important;
        margin-top: 6px !important;
        font-size: 0.72rem !important;
        white-space: normal !important;
      }
      .btn-sub-caption span.sep {
        display: none !important;
      }
      .btn-arrow-badge {
        display: none !important;
      }

      /* TRUST PILLS (2x2 GRID) */
      .trust-badges {
        display: grid !important;
        grid-template-columns: 1fr 1fr !important;
        gap: 8px 10px !important;
        width: 100% !important;
        max-width: 420px !important;
        margin-top: 16px !important;
      }
      .trust-pill {
        font-size: 0.72rem !important;
        justify-content: flex-start !important;
        gap: 5px !important;
      }

      /* PREVIEW WINDOW FRAME */
      .window-topbar {
        padding: 9px 12px !important;
      }
      .window-dots {
        gap: 6px !important;
      }
      .w-dot {
        width: 10px !important;
        height: 10px !important;
      }
      .window-tabs-preview {
        max-width: 165px !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        font-size: 0.68rem !important;
        padding: 3px 8px !important;
      }
      .window-dpapi-status {
        font-size: 0.65rem !important;
      }
      .callout-badge {
        display: none !important;
      }
      .zoom-hint {
        bottom: 10px !important;
        right: 10px !important;
        font-size: 0.68rem !important;
        padding: 4px 8px !important;
      }

      /* SECTION HEADERS */
      .section-header {
        margin: 45px 0 20px !important;
      }
      .section-title {
        font-size: clamp(1.5rem, 6vw, 2rem) !important;
        letter-spacing: -0.5px !important;
      }
      .section-subtitle {
        font-size: 0.88rem !important;
        line-height: 1.55 !important;
      }

      /* GALLERY CARDS */
      .gallery-showcase-card {
        border-radius: 18px !important;
      }
      .gallery-image-side {
        padding: 14px !important;
        border-right: none !important;
        border-bottom: 1px solid var(--border-card) !important;
      }
      .gallery-info-side {
        padding: 22px 16px !important;
      }
      .gallery-info-side h3 {
        font-size: 1.3rem !important;
      }
      .gallery-info-side p.desc {
        font-size: 0.88rem !important;
        margin-bottom: 16px !important;
      }
      .feature-points-list {
        gap: 12px !important;
      }
      .feature-point-item {
        font-size: 0.85rem !important;
      }
      .split-image-grid {
        grid-template-columns: 1fr !important;
        gap: 10px !important;
      }

      /* FEATURES SECTION */
      .features-grid {
        grid-template-columns: 1fr !important;
        gap: 14px !important;
        margin: 25px 0 45px !important;
      }
      .feature-card {
        padding: 22px 18px !important;
        border-radius: 16px !important;
      }
      .feature-card h3 {
        font-size: 1.2rem !important;
      }
      .feature-card p {
        font-size: 0.88rem !important;
      }

      /* THEMES GRID */
      .themes-container {
        padding: 22px 14px !important;
        margin: 25px 0 45px !important;
        border-radius: 18px !important;
      }
      .theme-swatches-grid {
        grid-template-columns: repeat(2, 1fr) !important;
        gap: 10px !important;
        margin-top: 20px !important;
      }
      .theme-swatch-card {
        padding: 10px !important;
      }
      .swatch-name {
        font-size: 0.78rem !important;
      }
      .swatch-tag {
        font-size: 0.65rem !important;
      }

      /* COMPARISON TABLE */
      .comparison-wrapper {
        margin: 25px 0 45px !important;
        border-radius: 16px !important;
      }
      th, td {
        padding: 10px 12px !important;
        font-size: 0.78rem !important;
      }
      th {
        font-size: 0.72rem !important;
      }

      /* SECURITY SECTION */
      .security-box-wrap {
        padding: 22px 14px !important;
        border-radius: 18px !important;
      }
      .security-grid {
        grid-template-columns: 1fr !important;
        gap: 12px !important;
      }
      .security-spec-card {
        padding: 16px 14px !important;
      }

      /* BOTTOM MEGA DOWNLOAD SECTION */
      .mega-download-card {
        padding: 32px 16px !important;
        border-radius: 20px !important;
        margin-top: 35px !important;
      }
      .mega-download-card h2 {
        font-size: clamp(1.5rem, 6vw, 2.2rem) !important;
      }
      .mega-download-card p.mega-lead {
        font-size: 0.88rem !important;
        margin-bottom: 22px !important;
      }
      .mega-btn-wrap {
        grid-template-columns: 1fr !important;
        gap: 12px !important;
      }
      .specs-grid {
        flex-direction: column !important;
        gap: 10px !important;
        align-items: center !important;
        margin-top: 22px !important;
      }

      /* STICKY FLOATING DOCK (MOBILE REDESIGN) */
      .sticky-download-dock {
        bottom: 12px !important;
        width: calc(100% - 20px) !important;
        max-width: 400px !important;
        padding: 8px 10px 8px 12px !important;
        gap: 8px !important;
        justify-content: space-between !important;
        border-radius: 35px !important;
      }
      .dock-info {
        gap: 8px !important;
        min-width: 0 !important;
      }
      .dock-logo {
        width: 28px !important;
        height: 28px !important;
        border-radius: 7px !important;
        flex-shrink: 0 !important;
      }
      .dock-logo svg {
        width: 14px !important;
        height: 14px !important;
      }
      .dock-text {
        min-width: 0 !important;
      }
      .dock-text .dock-title {
        font-size: 0.78rem !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      .dock-text .dock-sub {
        font-size: 0.64rem !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      .dock-actions {
        gap: 6px !important;
        flex-shrink: 0 !important;
      }
      .dock-btn {
        padding: 6px 10px !important;
        font-size: 0.7rem !important;
        border-radius: 25px !important;
        gap: 4px !important;
      }
      .dock-btn svg {
        width: 11px !important;
        height: 11px !important;
      }
      .dock-dismiss-btn {
        width: 24px !important;
        height: 24px !important;
        font-size: 1rem !important;
      }

      /* LIGHTBOX MODAL */
      .lightbox-modal {
        padding: 12px !important;
      }
      .lightbox-close {
        top: -38px !important;
        right: 0px !important;
        font-size: 1.8rem !important;
      }
    }

    /* Small Phone Screens (<= 360px) */
    @media (max-width: 360px) {
      .trust-badges {
        grid-template-columns: 1fr !important;
      }
      .theme-swatches-grid {
        grid-template-columns: 1fr !important;
      }
      .window-dpapi-status {
        display: none !important;
      }
      .window-tabs-preview {
        max-width: 130px !important;
      }
      .dock-text .dock-sub {
        display: none !important;
      }
    }
  </style>
</head>
<body>

  <!-- Ambient Glow Orbs -->
  <div class="ambient-glow glow-1"></div>
  <div class="ambient-glow glow-2"></div>
  <div class="ambient-glow glow-3"></div>

  <!-- Header -->
  <header>
    <a href="#" class="brand-link">
      <div class="brand-icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="4 17 10 11 4 5"></polyline>
          <line x1="12" y1="19" x2="20" y2="19"></line>
        </svg>
      </div>
      <div class="brand-title">
        <h1>NexusSSH</h1>
        <span>
          <span style="color:#65d692;">&#9679;</span> Powered by HotShells WSP
        </span>
      </div>
    </a>

    <nav class="nav-links">
      <a href="#overview" class="nav-link">Overview</a>
      <a href="#screenshots" class="nav-link">Screenshots</a>
      <a href="#copy-paste" class="nav-link">Fast Copy/Paste</a>
      <a href="#themes" class="nav-link">14 OP Themes</a>
      <a href="#security" class="nav-link">Security Vault</a>
      <a href="#comparison" class="nav-link">Comparison</a>
    </nav>

    <div class="nav-right">
      <a href="https://www.hotshells.net" target="_blank" class="btn btn-secondary-hotshells" style="background: rgba(49, 149, 255, 0.1); border-color: rgba(49, 149, 255, 0.3); color: #46bbff;">
        HotShells.net
      </a>
      <a href="#download" class="btn btn-nav-download">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        <span class="nav-dl-text-full">Download v1.0.0</span>
        <span class="nav-dl-text-short">Download</span>
      </a>
    </div>
  </header>

  <div class="container" id="overview">
    
    <!-- Hero Section -->
    <section class="hero">
      <div class="hero-badge-wrap">
        <span class="pulse-dot"></span>
        HotShells WSP Official Desktop Release &bull; Windows x64 &amp; Linux x64 v1.0.0
      </div>

      <h1>
        Next-Generation <span class="gradient-title">Private SSH &amp; SFTP</span><br class="desktop-break"/>
        Desktop Client for Power Users
      </h1>

      <p class="lead-text">
        Engineered for SysAdmins, DevOps, and Infrastructure Engineers. Built with Windows DPAPI hardware-encrypted credentials, instant PuTTY-style copy/paste engine, 14 vibrant OP themes, dual-pane SFTP, and 100% offline data ownership.
      </p>

      <!-- ==============================================
           THE MEGA DOWNLOAD BUTTON (IMPOSSIBLE TO MISS)
      ============================================== -->
      <div class="download-cta-block" id="download">
        <div class="download-platforms-row">
          <!-- WINDOWS DOWNLOAD -->
          <div>
            <div class="platform-label windows">
              <span class="os-dot"></span>
              Windows
            </div>
            <a href="release/NexusSSH1.0.0.exe" download class="super-download-btn" title="Click to download NexusSSH1.0.0.exe">
              <div class="btn-icon-cluster">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M0 3.449L9.75 2.1v9.451H0V3.449zm10.749-1.523L24 0v11.551H10.749V1.926zM0 12.449h9.75v9.451L0 20.551v-8.102zm10.749 0H24V24l-13.251-1.926V12.449z"/>
                </svg>
              </div>
              <div class="btn-text-content">
                <div class="btn-action-label">
                  <span>DOWNLOAD FOR WINDOWS</span>
                </div>
                <div class="btn-sub-caption">
                  <span>v1.0.0 Stable</span>
                  <span class="sep">&bull;</span>
                  <span>x64 Installer</span>
                  <span class="sep">&bull;</span>
                  <span class="chip">~122 MB</span>
                </div>
              </div>
              <div class="btn-arrow-badge">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
              </div>
            </a>
          </div>

          <!-- LINUX DOWNLOAD -->
          <div>
            <div class="platform-label linux">
              <span class="os-dot"></span>
              Linux (Debian / Ubuntu)
            </div>
            <a href="release/NexusSSH1.0.0.deb" download class="super-download-btn linux-btn" title="Click to download NexusSSH1.0.0.deb">
              <div class="btn-icon-cluster" style="background: rgba(245, 158, 11, 0.2); border-color: rgba(245, 158, 11, 0.4);">
                <!-- Linux Tux SVG -->
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12.504 0c-.155 0-.315.008-.48.021-4.226.333-3.105 4.807-3.17 6.298-.076 1.092-.3 1.953-1.05 3.02-.885 1.051-2.127 2.75-2.716 4.521-.278.832-.41 1.684-.287 2.489a.424.424 0 00-.11.135c-.26.268-.45.6-.663.839-.199.199-.485.267-.797.4-.313.136-.658.269-.864.68-.09.189-.136.394-.132.602 0 .199.027.4.055.536.058.399.116.728.04.97-.249.68-.28 1.145-.106 1.484.174.334.535.47.94.601.81.2 1.91.135 2.774.6.926.466 1.866.67 2.616.47.526-.116.97-.464 1.208-.946.587.38 1.162.234 1.558-.09.172-.138.328-.374.477-.575.15-.193.27-.355.387-.442.224-.162.464-.22.68-.186.217.033.413.153.602.254l.05.03c.398.22.792.413 1.212.49h.005c.336.06.627.032.883-.094.39-.21.64-.63.74-1.2.094-.55.002-.64-.046-.58-.075.092-.137.28-.3.58-.348.22-.763.195-1.086-.066a4.66 4.66 0 01-.27-.175c-.242-.165-.47-.322-.715-.378-.354-.078-.704.01-1.028.174a2.71 2.71 0 01-.235.15c-.158.099-.37.2-.465.12-.094-.077.012-.28.012-.28l.001-.005a1.855 1.855 0 01.062-.1c.07-.12.158-.27.257-.43.2-.321.46-.677.702-.95.24-.27.44-.455.54-.498.246-.094.526-.058.823.027.295.08.615.218.915.3.512.141.945.125 1.289-.07.174-.1.323-.254.437-.458.113-.2.19-.445.218-.69.073-.644-.075-1.332-.37-1.93-.296-.598-.68-1.102-1.006-1.448-.26-.27-.503-.428-.644-.406h-.005c-.121.018-.278.152-.413.387a5.787 5.787 0 00-.455 1.086c-.142.419-.247.787-.379.975-.066.09-.139.124-.224.119a.63.63 0 01-.28-.098c-.18-.102-.376-.263-.5-.384a2.63 2.63 0 01-.382-.489c-.073-.124-.132-.255-.165-.38a.84.84 0 01-.032-.263c.006-.112.04-.216.095-.291a.85.85 0 01.168-.165c.07-.057.162-.105.238-.145.076-.04.14-.072.18-.106.045-.036.085-.083.095-.157.01-.075-.017-.175-.096-.294-.155-.24-.426-.497-.674-.673-.246-.176-.467-.268-.6-.247a.455.455 0 00-.289.17 1.28 1.28 0 00-.211.37c-.065.18-.114.407-.155.605-.042.199-.071.38-.122.477a.36.36 0 01-.106.124.388.388 0 01-.165.06c-.132.02-.325-.037-.494-.183a1.86 1.86 0 01-.42-.56c-.1-.212-.16-.443-.185-.596-.012-.072-.016-.129-.015-.16 0-.032.003-.046.003-.046l-.001-.01a.635.635 0 00-.081-.166c-.046-.06-.115-.09-.198-.086-.085.003-.18.04-.284.082-.104.042-.213.093-.324.095a.472.472 0 01-.332-.128c-.09-.084-.152-.21-.183-.37a2.794 2.794 0 01-.03-.56V8.13c0-.086.007-.14.014-.184a.353.353 0 01.038-.108.43.43 0 01.094-.108.935.935 0 01.285-.14l.024-.01c.204-.076.502-.145.762-.362.261-.218.473-.523.596-.903.122-.38.156-.735.14-1.004a2.37 2.37 0 00-.085-.452c-.026-.098-.072-.197-.141-.255a.29.29 0 00-.208-.071.412.412 0 00-.21.074c-.106.07-.213.19-.338.338-.249.299-.545.74-.95 1.04-.404.303-.86.447-1.198.449-.339.001-.527-.125-.527-.125l-.002-.001a.386.386 0 01-.126-.167A.72.72 0 019.35 6.1c.005-.298.065-.646.139-.926.073-.28.147-.478.164-.517a.07.07 0 00.008-.033c.005-.084-.036-.186-.157-.257-.12-.073-.303-.11-.507-.095a2.03 2.03 0 00-.686.173c-.244.102-.46.228-.596.292a.727.727 0 01-.308.066c-.082-.004-.149-.039-.191-.106-.084-.14-.042-.405.047-.652.089-.247.216-.474.216-.474a8.495 8.495 0 012.89-2.883c.73-.464 1.514-.748 2.186-.748z"/>
                </svg>
              </div>
              <div class="btn-text-content">
                <div class="btn-action-label">
                  <span>DOWNLOAD FOR LINUX</span>
                </div>
                <div class="btn-sub-caption">
                  <span>v1.0.0 Stable</span>
                  <span class="sep">&bull;</span>
                  <span>.deb Package</span>
                  <span class="sep">&bull;</span>
                  <span class="chip" style="color: #f59e0b; border-color: rgba(245,158,11,0.4);">~109 MB</span>
                </div>
              </div>
              <div class="btn-arrow-badge">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
              </div>
            </a>
          </div>
        </div>

        <!-- Trust Badges -->
        <div class="trust-badges" style="margin-top: 22px;">
          <div class="trust-pill">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            Encrypted Credential Vault
          </div>
          <div class="trust-pill">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            100% Offline &bull; Zero Telemetry
          </div>
          <div class="trust-pill">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path><line x1="6" y1="1" x2="6" y2="4"></line><line x1="10" y1="1" x2="10" y2="4"></line><line x1="14" y1="1" x2="14" y2="4"></line></svg>
            Free Forever &bull; Both Platforms
          </div>
          <div class="trust-pill">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
            2FA TOTP App Lock Built-in
          </div>
        </div>
      </div>

      <!-- Hero Showcase Live Preview Frame -->
      <div class="hero-showcase">
        <div class="window-frame">
          <div class="window-topbar">
            <div class="window-dots">
              <span class="w-dot w-red"></span>
              <span class="w-dot w-yellow"></span>
              <span class="w-dot w-green"></span>
            </div>
            <div class="window-tabs-preview">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
              <span>vps.domain.com [administrator@vps.domain.com:22] &bull; ONLINE</span>
            </div>
            <div class="window-dpapi-status" style="font-size: 0.75rem; color: #65d692; font-family: 'JetBrains Mono', monospace; font-weight: 700;">
              DPAPI ACTIVE
            </div>
          </div>

          <div class="showcase-image-wrap" onclick="openLightbox('img/terminal_cyberpunk.webp')">
            <img src="img/terminal_cyberpunk.webp" alt="NexusSSH Live Terminal with HotShells MOTD Banner" />
            <div class="callout-badge callout-1">
              <span style="color: #46bbff;">&#9733;</span> HotShells Dynamic MOTD ASCII Banner
            </div>
            <div class="callout-badge callout-2">
              <span style="color: #65d692;">&#10004;</span> HyperViolet Theme (Active)
            </div>
            <div class="callout-badge callout-3">
              <span style="color: #f59e0b;">&#9889;</span> Sub-millisecond Keystroke Latency
            </div>
            <div class="zoom-hint">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
              Click screenshot to view full resolution
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==============================================
         INTERACTIVE SCREENSHOTS GALLERY
    ============================================== -->
    <section id="screenshots">
      <div class="section-header">
        <h2 class="section-title">Explore NexusSSH in High Resolution</h2>
        <p class="section-subtitle">
          Real screenshots taken from production builds running on Windows 11. Click any tab to examine the interface or click any screenshot to zoom in.
        </p>
      </div>

      <!-- Gallery Tabs Navigation -->
      <div class="gallery-nav">
        <button class="gallery-tab-btn active" onclick="switchGalleryTab('tab-prefs', this)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          Fast Copy/Paste &amp; Preferences
        </button>

        <button class="gallery-tab-btn" onclick="switchGalleryTab('tab-servers', this)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect><rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect><line x1="6" y1="6" x2="6.01" y2="6"></line><line x1="6" y1="18" x2="6.01" y2="18"></line></svg>
          Server Profile Management
        </button>

        <button class="gallery-tab-btn" onclick="switchGalleryTab('tab-keys', this)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2l-2 2m-1-1l-3 3m-2-2l-2 2m-2-2l-3 3m-1-1l-3 3m-2-2l-2 2"></path><circle cx="7.5" cy="15.5" r="5.5"></circle></svg>
          SSH Key Generator &amp; Vault
        </button>

        <button class="gallery-tab-btn" onclick="switchGalleryTab('tab-terminal', this)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
          Interactive Terminal &amp; MOTD
        </button>
      </div>

      <!-- Panel 1: Preferences & Fast Copy/Paste -->
      <div id="tab-prefs" class="gallery-panel active">
        <div class="gallery-showcase-card">
          <div class="gallery-image-side" onclick="openLightbox('img/app_preferences.webp')">
            <img src="img/app_preferences.webp" alt="NexusSSH Application Preferences Screen" />
            <div class="zoom-hint">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              Click to Enlarge
            </div>
          </div>

          <div class="gallery-info-side">
            <div class="panel-badge">&#9889; Ground-Up Reworked Subsystem</div>
            <h3>Fast Copy &amp; Paste Engine (PuTTY / Unix Mode)</h3>
            <p class="desc">
              Experience the fastest terminal clipboard engine available on Windows. No more fiddling with right-click menus when you need instant commands executed on remote clusters.
            </p>

            <ul class="feature-points-list">
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Copy on Select:</strong> Highlighting any text with the mouse or keyboard automatically copies to the OS clipboard on release.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Right-Click Direct Paste:</strong> Right-clicking anywhere inside the active terminal immediately pastes your clipboard and refocuses cursor.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>14 OP Color Schemes:</strong> Pick from HyperViolet, Cyberpunk Neon, Monokai Pro, Matrix, and more with instant visual swatch preview.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Typography Customization:</strong> Adjust JetBrains Mono / Fira Code font family, font size slider (px), cursor style (Block, Underline, Bar), and blinking animations.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Panel 2: Server Profile Management -->
      <div id="tab-servers" class="gallery-panel">
        <div class="gallery-showcase-card">
          <div class="gallery-image-side">
            <div class="split-image-grid">
              <img src="img/edit_server_password.webp" alt="Edit Server Profile - Password Auth" onclick="openLightbox('img/edit_server_password.webp'); event.stopPropagation();" style="cursor:zoom-in;" />
              <img src="img/edit_server_key.webp" alt="Edit Server Profile - SSH Key Auth" onclick="openLightbox('img/edit_server_key.webp'); event.stopPropagation();" style="cursor:zoom-in;" />
            </div>
            <div class="zoom-hint">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              Click to Enlarge
            </div>
          </div>

          <div class="gallery-info-side">
            <div class="panel-badge">&#128274; Hardware-Encrypted Profiles</div>
            <h3>Intelligent Server Profile Manager</h3>
            <p class="desc">
              Organize dozens of production, staging, and infrastructure nodes with color-coded tags, group hierarchies, and instant favorite stars.
            </p>

            <ul class="feature-points-list">
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>DPAPI Hardware-Bound Storage:</strong> Hostnames, IP addresses, credentials, and notes are encrypted with Windows DPAPI at rest.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Dual Authentication Modes:</strong> Seamlessly switch between Password authentication and Key-based authentication with assigned Ed25519/RSA keys.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Internal Action Layout:</strong> Favorite stars and three-dots action menus are securely nested inside the card boundaries with zero spillover.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Color Tags &amp; Organization:</strong> Group servers by environment (`production`, `vps`, `radio`, `database`) with custom visual color badges.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Panel 3: SSH Key Generator & Vault -->
      <div id="tab-keys" class="gallery-panel">
        <div class="gallery-showcase-card">
          <div class="gallery-image-side">
            <div class="split-image-grid">
              <img src="img/generate_key.webp" alt="Generate New SSH Keypair Modal" onclick="openLightbox('img/generate_key.webp'); event.stopPropagation();" style="cursor:zoom-in;" />
              <img src="img/import_key.webp" alt="Import Existing SSH Key Modal" onclick="openLightbox('img/import_key.webp'); event.stopPropagation();" style="cursor:zoom-in;" />
            </div>
            <div class="zoom-hint">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              Click to Enlarge
            </div>
          </div>

          <div class="gallery-info-side">
            <div class="panel-badge">&#128272; Built-in Cryptographic Key Vault</div>
            <h3>Integrated Keypair Generator &amp; Multi-Format Importer</h3>
            <p class="desc">
              Generate military-grade cryptographic keypairs right inside the app with zero command-line complexity. Never expose your private keys to plaintext files.
            </p>

            <ul class="feature-points-list">
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Ed25519 &amp; RSA-4096 Generator:</strong> Instant keypair generation with custom comment, optional passphrase, and automatic Windows DPAPI vault storage.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Universal Import Support:</strong> Easily import existing OpenSSH, PEM, and PuTTY (.ppk) private keys via file browser or raw text paste.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Zero Disk Plaintext:</strong> Private keys are never saved in plaintext files or standard registry keys; they remain protected inside the encrypted database vault.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>One-Click Public Key Copy:</strong> Quickly copy the public key line to append directly to remote `~/.ssh/authorized_keys`.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Panel 4: Terminal & MOTD -->
      <div id="tab-terminal" class="gallery-panel">
        <div class="gallery-showcase-card">
          <div class="gallery-image-side" onclick="openLightbox('img/terminal_cyberpunk.webp')">
            <img src="img/terminal_cyberpunk.webp" alt="Interactive Terminal Session" />
            <div class="zoom-hint">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              Click to Enlarge
            </div>
          </div>

          <div class="gallery-info-side">
            <div class="panel-badge">&#128187; High-Speed xterm.js Rendering</div>
            <h3>Fluid Terminal Experience &amp; HotShells Banner</h3>
            <p class="desc">
              Enjoy lightning-fast remote command-line work with smooth scrollable viewport, full Unicode and UTF-8 support, and comprehensive escape sequence rendering.
            </p>

            <ul class="feature-points-list">
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Custom HotShells MOTD:</strong> ASCII banner greets every connection with connection status, remote kernel info, and host key verification.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Clean Dual-Level Buffer Clearing:</strong> The Clear Buffer action sends both `\x0c` to bash/zsh and RIS escape codes to xterm, preventing ghost characters.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Seamless SFTP Switching:</strong> Toggle between terminal shell and dual-pane graphical SFTP without connection drops or UI freeze.
                </div>
              </li>
              <li class="feature-point-item">
                <span class="point-icon">&#10004;</span>
                <div>
                  <strong>Zero-Delay Tab Management:</strong> Connect to multiple servers simultaneously across dedicated isolated tabs with active state indicators.
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ==============================================
         CORE ARCHITECTURAL HIGHLIGHTS
    ============================================== -->
    <section id="copy-paste" style="margin-top: 80px;">
      <div class="section-header">
        <h2 class="section-title">Built with Cutting-Edge Desktop Technology</h2>
        <p class="section-subtitle">
          Designed from the ground up to eliminate the shortcomings of legacy tools like PuTTY and subscription-bound cloud clients.
        </p>
      </div>

      <div class="features-grid">
        <div class="feature-card">
          <div class="feature-icon-box box-blue">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
          </div>
          <h3>Fast Copy &amp; Paste Engine</h3>
          <p>
            Native PuTTY / Unix behavior. Dragging mouse selects and copies immediately to OS clipboard on release (`copyOnSelect: true`). Right-clicking pastes text straight into the remote shell without menus.
          </p>
          <div class="feature-tag-list">
            <span class="tag-badge">PuTTY Mode</span>
            <span class="tag-badge">Debounced Drag</span>
            <span class="tag-badge">Zero Lag</span>
          </div>
        </div>

        <div class="feature-card">
          <div class="feature-icon-box box-purple">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>
          </div>
          <h3>14 OP Color Schemes</h3>
          <p>
            Vibrant, high-contrast themes including Cyberpunk Neon (OP), Synthwave 84, Dracula Pro, Tokyo Night, and Hyper Violet. Your chosen theme permanently persists across all sessions.
          </p>
          <div class="feature-tag-list">
            <span class="tag-badge">14 Themes</span>
            <span class="tag-badge">SQLite Stored</span>
            <span class="tag-badge">Instant Preview</span>
          </div>
        </div>

        <div class="feature-card">
          <div class="feature-icon-box box-emerald">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
          </div>
          <h3>Hardware DPAPI Encryption</h3>
          <p>
            All saved server passwords, private SSH keys, and server profile details are encrypted using Windows DPAPI (Data Protection API). If someone copies your database, they cannot decrypt your data.
          </p>
          <div class="feature-tag-list">
            <span class="tag-badge">Windows DPAPI</span>
            <span class="tag-badge">Hardware Bound</span>
            <span class="tag-badge">Zero Plaintext</span>
          </div>
        </div>

        <div class="feature-card">
          <div class="feature-icon-box box-rose">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          </div>
          <h3>App Lock &amp; 2FA TOTP Security</h3>
          <p>
            Protect the app with an optional master startup password (PBKDF2 100,000 iterations) and 2-Factor Authentication using Google Authenticator / Authy with an interactive QR code scanner.
          </p>
          <div class="feature-tag-list">
            <span class="tag-badge">PBKDF2-SHA256</span>
            <span class="tag-badge">TOTP RFC 6238</span>
            <span class="tag-badge">QR Code</span>
          </div>
        </div>

        <div class="feature-card">
          <div class="feature-icon-box box-amber">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 16 12 12 8 16"></polyline><line x1="12" y1="12" x2="12" y2="21"></line><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"></path></svg>
          </div>
          <h3>Integrated Dual-Pane SFTP</h3>
          <p>
            Seamlessly browse remote server file systems alongside your local Windows explorer. Upload, download, create directories, and manage files with live transfer progress bars.
          </p>
          <div class="feature-tag-list">
            <span class="tag-badge">Dual Pane</span>
            <span class="tag-badge">File Transfers</span>
            <span class="tag-badge">Live Progress</span>
          </div>
        </div>

        <div class="feature-card">
          <div class="feature-icon-box box-cyan">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>
          </div>
          <h3>Clean Zero-Trace Uninstaller</h3>
          <p>
            Custom NSIS uninstaller includes an explicit prompt to purge all saved profiles, settings, and database files. Leaves 0 orphan files behind in `%APPDATA%` or registry.
          </p>
          <div class="feature-tag-list">
            <span class="tag-badge">NSIS Script</span>
            <span class="tag-badge">Full Purge</span>
            <span class="tag-badge">0 Orphan Files</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ==============================================
         14 OP COLOR SCHEMES SHOWCASE
    ============================================== -->
    <section id="themes">
      <div class="themes-container">
        <div style="text-align: center;">
          <div class="panel-badge">&#127912; High-Contrast Readability</div>
          <h2 class="section-title">14 OP Curated Terminal Color Schemes</h2>
          <p class="section-subtitle">
            Engineered for prolonged coding and system administration sessions with maximum contrast and zero eye strain.
          </p>
        </div>

        <div class="theme-swatches-grid">
          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#00f0ff;"></span>
              <span class="s-dot" style="background:#ff0055;"></span>
              <span class="s-dot" style="background:#ffe600;"></span>
            </div>
            <div class="swatch-name">Cyberpunk Neon (OP)</div>
            <div class="swatch-tag">High-Contrast Active</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#d946ef;"></span>
              <span class="s-dot" style="background:#8b5cf6;"></span>
              <span class="s-dot" style="background:#ec4899;"></span>
            </div>
            <div class="swatch-name">Hyper Violet</div>
            <div class="swatch-tag">Modern Gradient</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#bd93f9;"></span>
              <span class="s-dot" style="background:#50fa7b;"></span>
              <span class="s-dot" style="background:#ff79c6;"></span>
            </div>
            <div class="swatch-name">Dracula Pro</div>
            <div class="swatch-tag">Developer Classic</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#00ff66;"></span>
              <span class="s-dot" style="background:#008f11;"></span>
              <span class="s-dot" style="background:#00ff41;"></span>
            </div>
            <div class="swatch-name">Matrix Cyber</div>
            <div class="swatch-tag">Retro Green Monospace</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#7aa2f7;"></span>
              <span class="s-dot" style="background:#bb9af7;"></span>
              <span class="s-dot" style="background:#7dcfff;"></span>
            </div>
            <div class="swatch-name">Tokyo Night</div>
            <div class="swatch-tag">Calm Blue Neon</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#88c0d0;"></span>
              <span class="s-dot" style="background:#81a1c1;"></span>
              <span class="s-dot" style="background:#b48ead;"></span>
            </div>
            <div class="swatch-name">Nord Frost</div>
            <div class="swatch-tag">Arctic Clean Palette</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#f92aad;"></span>
              <span class="s-dot" style="background:#2de2e6;"></span>
              <span class="s-dot" style="background:#fe53bb;"></span>
            </div>
            <div class="swatch-name">Synthwave 84</div>
            <div class="swatch-tag">Retro 80s Sunset</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#ffd866;"></span>
              <span class="s-dot" style="background:#fc9867;"></span>
              <span class="s-dot" style="background:#78dce8;"></span>
            </div>
            <div class="swatch-name">Monokai Pro</div>
            <div class="swatch-tag">Sublime Heritage</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#ffc600;"></span>
              <span class="s-dot" style="background:#0088ff;"></span>
              <span class="s-dot" style="background:#ff9d00;"></span>
            </div>
            <div class="swatch-name">Cobalt2 Neon</div>
            <div class="swatch-tag">Vibrant Deep Navy</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#cba6f7;"></span>
              <span class="s-dot" style="background:#f38ba8;"></span>
              <span class="s-dot" style="background:#a6e3a1;"></span>
            </div>
            <div class="swatch-name">Catppuccin Mocha</div>
            <div class="swatch-tag">Soothing Pastel</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#fabd2f;"></span>
              <span class="s-dot" style="background:#fe8019;"></span>
              <span class="s-dot" style="background:#b8bb26;"></span>
            </div>
            <div class="swatch-name">Gruvbox Dark</div>
            <div class="swatch-tag">Warm Retro Tones</div>
          </div>

          <div class="theme-swatch-card">
            <div class="swatch-dots">
              <span class="s-dot" style="background:#10b981;"></span>
              <span class="s-dot" style="background:#34d399;"></span>
              <span class="s-dot" style="background:#059669;"></span>
            </div>
            <div class="swatch-name">Emerald Forest</div>
            <div class="swatch-tag">Deep Nature Green</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==============================================
         COMPARISON TABLE (NEXUSSSH VS OTHERS)
    ============================================== -->
    <section id="comparison">
      <div class="section-header">
        <h2 class="section-title">Why Professionals Choose NexusSSH</h2>
        <p class="section-subtitle">
          A direct comparison between NexusSSH, legacy terminal utilities, and commercial subscription tools.
        </p>
      </div>

      <div class="table-scroll-hint">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 18 9 12 15 6"></polyline></svg>
        <span>Swipe horizontally to compare full specs</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </div>

      <div class="comparison-wrapper">
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th style="min-width: 170px;">Capability / Feature</th>
                <th class="col-nexus" style="min-width: 170px;">NexusSSH (HotShells)</th>
                <th style="min-width: 105px;">Termius</th>
                <th style="min-width: 95px;">PuTTY</th>
                <th style="min-width: 130px;">Windows Terminal</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Data Ownership &amp; Privacy</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; 100% Local Vault</span></td>
                <td><span class="check-bad">&#10008; Requires Cloud Sync</span></td>
                <td><span class="check-ok">&#10004; Local Only</span></td>
                <td><span class="check-ok">&#10004; Local Only</span></td>
              </tr>
              <tr>
                <td><strong>Saved Profiles Encryption at Rest</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; Windows DPAPI Hardware</span></td>
                <td>Encrypted Cloud</td>
                <td><span class="check-bad">&#10008; Plaintext Registry</span></td>
                <td><span class="check-bad">&#10008; Plaintext JSON</span></td>
              </tr>
              <tr>
                <td><strong>Copy on Select &amp; Right-Click Paste</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; Fully Configurable</span></td>
                <td>Partial</td>
                <td>Fixed Direct Paste</td>
                <td>Keyboard Only</td>
              </tr>
              <tr>
                <td><strong>14 OP Color Schemes</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; 1-Click UI Picker</span></td>
                <td>Limited Basic</td>
                <td><span class="check-bad">&#10008; Manual Hex Codes</span></td>
                <td>Manual JSON</td>
              </tr>
              <tr>
                <td><strong>Integrated Graphical SFTP</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; Built-in Dual Pane</span></td>
                <td>Paid Plan Only ($120/yr)</td>
                <td><span class="check-bad">&#10008; None</span></td>
                <td><span class="check-bad">&#10008; None</span></td>
              </tr>
              <tr>
                <td><strong>Startup App Lock &amp; 2FA TOTP</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; PBKDF2 + QR Code</span></td>
                <td>Paid Plan Only</td>
                <td><span class="check-bad">&#10008; None</span></td>
                <td><span class="check-bad">&#10008; None</span></td>
              </tr>
              <tr>
                <td><strong>Clean Zero-Trace Uninstaller</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; Total AppData Purge</span></td>
                <td><span class="check-bad">&#10008; Leaves AppData</span></td>
                <td><span class="check-bad">&#10008; Leaves Registry</span></td>
                <td>Store App</td>
              </tr>
              <tr>
                <td><strong>Pricing Model</strong></td>
                <td class="col-nexus"><span class="check-ok">&#10004; 100% Free Forever</span></td>
                <td>$120 / year / user</td>
                <td>Free</td>
                <td>Free</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ==============================================
         SECURITY & CRYPTOGRAPHIC SPECIFICATIONS
    ============================================== -->
    <section id="security" style="margin-top: 40px;">
      <div class="security-box-wrap" style="background: var(--bg-card); border: 1px solid var(--border-card); border-radius: 22px; padding: 40px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <div class="panel-badge">&#128737; Hardened Security Standard</div>
          <h2 class="section-title">Zero-Trust Cryptographic Specifications</h2>
          <p class="section-subtitle">
            All encryption routines execute locally on your physical machine. Your credentials never touch any remote cloud server.
          </p>
        </div>

        <div class="security-grid">
          <div class="security-spec-card">
            <div style="color: #65d692; font-weight: 700; margin-bottom: 6px;">Profile Storage</div>
            <div style="color: #fff; font-size: 1rem; font-weight: 800;">Windows DPAPI (NCrypt)</div>
            <div style="color: var(--text-muted); font-size: 0.75rem; margin-top: 4px;">Bound to physical user hardware keys</div>
          </div>

          <div class="security-spec-card">
            <div style="color: #65d692; font-weight: 700; margin-bottom: 6px;">Database Architecture</div>
            <div style="color: #fff; font-size: 1rem; font-weight: 800;">SQLite WASM Engine</div>
            <div style="color: var(--text-muted); font-size: 0.75rem; margin-top: 4px;">Zero daemon services, 100% in-process</div>
          </div>

          <div class="security-spec-card">
            <div style="color: #65d692; font-weight: 700; margin-bottom: 6px;">Backup Encryption</div>
            <div style="color: #fff; font-size: 1rem; font-weight: 800;">AES-256-GCM</div>
            <div style="color: var(--text-muted); font-size: 0.75rem; margin-top: 4px;">128-bit authentication tag with PBKDF2</div>
          </div>

          <div class="security-spec-card">
            <div style="color: #65d692; font-weight: 700; margin-bottom: 6px;">Two-Factor Authentication</div>
            <div style="color: #fff; font-size: 1rem; font-weight: 800;">RFC 6238 TOTP</div>
            <div style="color: var(--text-muted); font-size: 0.75rem; margin-top: 4px;">Compatible with Google Authenticator &amp; Authy</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==============================================
         GRAND CALL-TO-ACTION DOWNLOAD SECTION
    ============================================== -->
    <section class="mega-download-card">
      <div style="display: inline-flex; align-items: center; gap: 8px; padding: 6px 16px; border-radius: 50px; background: rgba(101, 214, 146, 0.15); border: 1px solid rgba(101, 214, 146, 0.35); color: #65d692; font-size: 0.8rem; font-weight: 700; margin-bottom: 20px;">
        &#10004; Available for Windows &amp; Linux
      </div>

      <h2>Get NexusSSH Now</h2>
      <p class="mega-lead">
        Download the official build for your platform, set up your servers with military-grade encryption, and experience the fastest SSH terminal client available.
      </p>

      <div class="mega-btn-wrap">
        <!-- Windows -->
        <a href="release/NexusSSH1.0.0.exe" download class="super-download-btn">
          <div class="btn-icon-cluster">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
              <path d="M0 3.449L9.75 2.1v9.451H0V3.449zm10.749-1.523L24 0v11.551H10.749V1.926zM0 12.449h9.75v9.451L0 20.551v-8.102zm10.749 0H24V24l-13.251-1.926V12.449z"/>
            </svg>
          </div>
          <div class="btn-text-content">
            <div class="btn-action-label">
              <span>WINDOWS INSTALLER</span>
            </div>
            <div class="btn-sub-caption">
              <span>NexusSSH1.0.0.exe</span>
              <span class="sep">&bull;</span>
              <span class="chip">~122 MB</span>
            </div>
          </div>
          <div class="btn-arrow-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </div>
        </a>

        <!-- Linux -->
        <a href="release/NexusSSH1.0.0.deb" download class="super-download-btn linux-btn">
          <div class="btn-icon-cluster" style="background: rgba(245, 158, 11, 0.2); border-color: rgba(245, 158, 11, 0.4);">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.504 0c-.155 0-.315.008-.48.021-4.226.333-3.105 4.807-3.17 6.298-.076 1.092-.3 1.953-1.05 3.02-.885 1.051-2.127 2.75-2.716 4.521-.278.832-.41 1.684-.287 2.489a.424.424 0 00-.11.135c-.26.268-.45.6-.663.839-.199.199-.485.267-.797.4-.313.136-.658.269-.864.68-.09.189-.136.394-.132.602 0 .199.027.4.055.536.058.399.116.728.04.97-.249.68-.28 1.145-.106 1.484.174.334.535.47.94.601.81.2 1.91.135 2.774.6.926.466 1.866.67 2.616.47.526-.116.97-.464 1.208-.946.587.38 1.162.234 1.558-.09.172-.138.328-.374.477-.575.15-.193.27-.355.387-.442.224-.162.464-.22.68-.186.217.033.413.153.602.254l.05.03c.398.22.792.413 1.212.49h.005c.336.06.627.032.883-.094.39-.21.64-.63.74-1.2.094-.55.002-.64-.046-.58-.075.092-.137.28-.3.58-.348.22-.763.195-1.086-.066a4.66 4.66 0 01-.27-.175c-.242-.165-.47-.322-.715-.378-.354-.078-.704.01-1.028.174a2.71 2.71 0 01-.235.15c-.158.099-.37.2-.465.12-.094-.077.012-.28.012-.28l.001-.005a1.855 1.855 0 01.062-.1c.07-.12.158-.27.257-.43.2-.321.46-.677.702-.95.24-.27.44-.455.54-.498.246-.094.526-.058.823.027.295.08.615.218.915.3.512.141.945.125 1.289-.07.174-.1.323-.254.437-.458.113-.2.19-.445.218-.69.073-.644-.075-1.332-.37-1.93-.296-.598-.68-1.102-1.006-1.448-.26-.27-.503-.428-.644-.406h-.005c-.121.018-.278.152-.413.387a5.787 5.787 0 00-.455 1.086c-.142.419-.247.787-.379.975-.066.09-.139.124-.224.119a.63.63 0 01-.28-.098c-.18-.102-.376-.263-.5-.384a2.63 2.63 0 01-.382-.489c-.073-.124-.132-.255-.165-.38a.84.84 0 01-.032-.263c.006-.112.04-.216.095-.291a.85.85 0 01.168-.165c.07-.057.162-.105.238-.145.076-.04.14-.072.18-.106.045-.036.085-.083.095-.157.01-.075-.017-.175-.096-.294-.155-.24-.426-.497-.674-.673-.246-.176-.467-.268-.6-.247a.455.455 0 00-.289.17 1.28 1.28 0 00-.211.37c-.065.18-.114.407-.155.605-.042.199-.071.38-.122.477a.36.36 0 01-.106.124.388.388 0 01-.165.06c-.132.02-.325-.037-.494-.183a1.86 1.86 0 01-.42-.56c-.1-.212-.16-.443-.185-.596-.012-.072-.016-.129-.015-.16 0-.032.003-.046.003-.046l-.001-.01a.635.635 0 00-.081-.166c-.046-.06-.115-.09-.198-.086-.085.003-.18.04-.284.082-.104.042-.213.093-.324.095a.472.472 0 01-.332-.128c-.09-.084-.152-.21-.183-.37a2.794 2.794 0 01-.03-.56V8.13c0-.086.007-.14.014-.184a.353.353 0 01.038-.108.43.43 0 01.094-.108.935.935 0 01.285-.14l.024-.01c.204-.076.502-.145.762-.362.261-.218.473-.523.596-.903.122-.38.156-.735.14-1.004a2.37 2.37 0 00-.085-.452c-.026-.098-.072-.197-.141-.255a.29.29 0 00-.208-.071.412.412 0 00-.21.074c-.106.07-.213.19-.338.338-.249.299-.545.74-.95 1.04-.404.303-.86.447-1.198.449-.339.001-.527-.125-.527-.125l-.002-.001a.386.386 0 01-.126-.167A.72.72 0 019.35 6.1c.005-.298.065-.646.139-.926.073-.28.147-.478.164-.517a.07.07 0 00.008-.033c.005-.084-.036-.186-.157-.257-.12-.073-.303-.11-.507-.095a2.03 2.03 0 00-.686.173c-.244.102-.46.228-.596.292a.727.727 0 01-.308.066c-.082-.004-.149-.039-.191-.106-.084-.14-.042-.405.047-.652.089-.247.216-.474.216-.474a8.495 8.495 0 012.89-2.883c.73-.464 1.514-.748 2.186-.748z"/>
            </svg>
          </div>
          <div class="btn-text-content">
            <div class="btn-action-label">
              <span>LINUX .DEB PACKAGE</span>
            </div>
            <div class="btn-sub-caption">
              <span>NexusSSH1.0.0.deb</span>
              <span class="sep">&bull;</span>
              <span class="chip" style="color: #f59e0b; border-color: rgba(245,158,11,0.4);">~109 MB</span>
            </div>
          </div>
          <div class="btn-arrow-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </div>
        </a>
      </div>

      <div class="specs-grid">
        <div class="spec-item">
          <span>Windows:</span>
          <strong>Windows 10 / 11 (64-bit)</strong>
        </div>
        <div class="spec-item">
          <span>Linux:</span>
          <strong>Debian / Ubuntu x64 (.deb)</strong>
        </div>
        <div class="spec-item">
          <span>License:</span>
          <strong>Free &bull; Self-Hosted</strong>
        </div>
      </div>
    </section>

  </div>

  <!-- ==============================================
       STICKY FLOATING DOWNLOAD DOCK (ALWAYS VISIBLE)
  ============================================== -->
  <div class="sticky-download-dock" id="floatingDock">
    <div class="dock-info">
      <div class="dock-logo">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5">
          <polyline points="4 17 10 11 4 5"></polyline>
          <line x1="12" y1="19" x2="20" y2="19"></line>
        </svg>
      </div>
      <div class="dock-text">
        <div class="dock-title">NexusSSH v1.0.0</div>
        <div class="dock-sub">Windows &amp; Linux</div>
      </div>
    </div>

    <div class="dock-actions">
      <a href="release/NexusSSH1.0.0.exe" download class="dock-btn" title="Windows Installer">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M0 3.449L9.75 2.1v9.451H0V3.449zm10.749-1.523L24 0v11.551H10.749V1.926zM0 12.449h9.75v9.451L0 20.551v-8.102zm10.749 0H24V24l-13.251-1.926V12.449z"/></svg>
        <span>.exe</span>
      </a>
      <a href="release/NexusSSH1.0.0.deb" download class="dock-btn dock-btn-linux" title="Linux .deb Package">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12.504 0c-.155 0-.315.008-.48.021-4.226.333-3.105 4.807-3.17 6.298-.076 1.092-.3 1.953-1.05 3.02-.885 1.051-2.127 2.75-2.716 4.521-.278.832-.41 1.684-.287 2.489a.424.424 0 00-.11.135c-.26.268-.45.6-.663.839-.199.199-.485.267-.797.4-.313.136-.658.269-.864.68-.09.189-.136.394-.132.602 0 .199.027.4.055.536.058.399.116.728.04.97-.249.68-.28 1.145-.106 1.484.174.334.535.47.94.601.81.2 1.91.135 2.774.6.926.466 1.866.67 2.616.47.526-.116.97-.464 1.208-.946.587.38 1.162.234 1.558-.09.172-.138.328-.374.477-.575.15-.193.27-.355.387-.442.224-.162.464-.22.68-.186.217.033.413.153.602.254l.05.03c.398.22.792.413 1.212.49h.005c.336.06.627.032.883-.094.39-.21.64-.63.74-1.2z"/></svg>
        <span>.deb</span>
      </a>
      <button class="dock-dismiss-btn" onclick="dismissDock(event)" title="Dismiss floating bar" aria-label="Dismiss">&times;</button>
    </div>
  </div>

  <!-- LIGHTBOX MODAL FOR HIGH-RES INSPECTION -->
  <div class="lightbox-modal" id="lightboxModal" onclick="closeLightbox(event)">
    <div class="lightbox-content">
      <button class="lightbox-close" onclick="closeLightbox()">&times;</button>
      <img id="lightboxImg" src="" alt="Enlarged Screenshot" />
    </div>
  </div>

  <!-- Footer -->
  <footer>
    <div style="display: flex; justify-content: center; align-items: center; gap: 10px; margin-bottom: 12px;">
      <span style="font-weight: 800; color: #fff; font-size: 1.1rem; letter-spacing: -0.5px;">NexusSSH</span>
      <span style="color: #46bbff;">&bull;</span>
      <span>Designed &amp; Engineered by <a href="https://www.HotShells.net" target="_blank">HotShells WSP</a></span>
    </div>
    <p style="font-size: 0.8rem; color: #64748b;">
      NexusSSH is a proprietary high-performance terminal client. HotShells and NexusSSH are registered marks &bull; <?= date("Y") ?>
    </p>
  </footer>

  <script>
    // Tab switching in Screenshots Gallery
    function switchGalleryTab(panelId, btnElement) {
      document.querySelectorAll('.gallery-panel').forEach(panel => {
        panel.classList.remove('active');
      });
      document.querySelectorAll('.gallery-tab-btn').forEach(btn => {
        btn.classList.remove('active');
      });

      const target = document.getElementById(panelId);
      if (target) target.classList.add('active');
      if (btnElement) {
        btnElement.classList.add('active');
        if (btnElement.scrollIntoView) {
          btnElement.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }
    }

    // Lightbox Modal for Screenshots
    function openLightbox(imgSrc) {
      const modal = document.getElementById('lightboxModal');
      const img = document.getElementById('lightboxImg');
      if (modal && img) {
        img.src = imgSrc;
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
      }
    }

    function closeLightbox(e) {
      if (!e || e.target.id === 'lightboxModal' || e.target.classList.contains('lightbox-close')) {
        const modal = document.getElementById('lightboxModal');
        if (modal) {
          modal.classList.remove('active');
          document.body.style.overflow = 'auto';
        }
      }
    }

    // Escape key closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLightbox();
    });

    // Smart Floating Dock Scroll Visibility & Dismissal
    let dockDismissed = false;
    const floatingDock = document.getElementById('floatingDock');

    function updateDockVisibility() {
      if (dockDismissed || !floatingDock) return;
      const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop;
      // Show dock only once user scrolls down past the hero download CTA (~360px)
      if (scrollY > 360) {
        floatingDock.classList.add('dock-visible');
      } else {
        floatingDock.classList.remove('dock-visible');
      }
    }

    function dismissDock(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      dockDismissed = true;
      if (floatingDock) {
        floatingDock.classList.remove('dock-visible');
        floatingDock.style.display = 'none';
      }
    }

    window.addEventListener('scroll', updateDockVisibility, { passive: true });
    updateDockVisibility();
  </script>
</body>
</html>
