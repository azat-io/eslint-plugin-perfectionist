import { ImageResponse } from 'takumi-js/response'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import logo from '../public/logo.svg?raw'

const STYLES = `
  .card {
    display: flex;
    align-items: center;
    inline-size: 100%;
    block-size: 100%;
    color: #fff;
    background: #232428;
  }

  .bars {
    display: flex;
    flex-shrink: 0;
    flex-direction: column;
    gap: 52px;
    align-items: flex-start;
  }

  .bar {
    inline-size: 350px;
    block-size: 74px;
    background: #28292d;
    border-radius: 0 8px 8px 0;
  }

  .bar:nth-child(2) {
    inline-size: 250px;
  }

  .bar:nth-child(3) {
    inline-size: 150px;
  }

  .bars-right {
    align-items: flex-end;
  }

  .bars-right .bar {
    border-radius: 8px 0 0 8px;
  }

  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-inline-size: 0;
    text-align: center;
  }

  .logo {
    display: flex;
    inline-size: 250px;
    block-size: 250px;
  }

  .logo svg {
    inline-size: 100%;
    block-size: 100%;
  }

  .name {
    margin: 0;
    font: 700 55px / 68px 'Space Grotesk';
  }

  .title {
    max-inline-size: 520px;
    margin: 0;
    font: 400 26px / 36px Inter;
  }
`

let fonts = path.join(process.cwd(), 'docs', 'public', 'fonts')

export function openGraph(title: string): ImageResponse {
  let escapedTitle = title
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  let html = `
    <div class="card">
      <div class="bars">
        <div class="bar"></div>
        <div class="bar"></div>
        <div class="bar"></div>
      </div>
      <div class="content">
        <div class="logo">${logo}</div>
        <h1 class="name">Perfectionist</h1>
        <p class="title">${escapedTitle}</p>
      </div>
      <div class="bars bars-right">
        <div class="bar"></div>
        <div class="bar"></div>
        <div class="bar"></div>
      </div>
    </div>
  `
  return new ImageResponse(html, {
    fonts: [
      {
        data: () => readFile(path.join(fonts, 'inter-regular.woff2')),
        name: 'Inter',
        weight: 400,
      },
      {
        data: () => readFile(path.join(fonts, 'space-grotesk-bold.woff2')),
        name: 'Space Grotesk',
        weight: 700,
      },
    ],
    css: STYLES,
    width: 1200,
    height: 630,
  })
}
