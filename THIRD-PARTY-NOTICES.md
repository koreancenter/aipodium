# Third-Party Open Source & Infrastructure Notices

AI Podium is licensed under the **MIT License** (see [LICENSE](./LICENSE)).

This project incorporates open-source software packages, web fonts, and integrates with external cloud infrastructure services. Below are the attributions, license selections, and standard license texts for third-party components used by AI Podium.

---

## 1. Core UI & Visualization

| Package | Version | License (SPDX) | Repository / Website | Notes |
| --- | --- | --- | --- | --- |
| `react` | 19.3.1 | MIT | https://github.com/facebook/react | Core UI library |
| `react-dom` | 19.3.1 | MIT | https://github.com/facebook/react | DOM renderer for React |
| `tailwindcss` | 4.3.5 | MIT | https://github.com/tailwindlabs/tailwindcss | Utility-first CSS framework |
| `@tailwindcss/vite` | 4.3.5 | MIT | https://github.com/tailwindlabs/tailwindcss | Vite integration for Tailwind CSS |
| `lucide-react` | 0.546.0 | ISC (portions Feather MIT) | https://github.com/lucide-icons/lucide | Icon toolkit; portions derived from Feather Icons (MIT) |
| `motion` | 12.43.0 | MIT | https://github.com/motiondivision/motion | Animation library for React |
| `recharts` | 3.11.3 | MIT | https://github.com/recharts/recharts | Composable charting library |

## 2. Editor, Markdown & Sanitization

| Package | Version | License (SPDX) | Repository / Website | Notes |
| --- | --- | --- | --- | --- |
| `@tiptap/*` | 3.35.2 | MIT | https://github.com/ueberdosis/tiptap | `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/pm`, `@tiptap/extension-placeholder`, `@tiptap/extension-table`, `@tiptap/extension-table-cell`, `@tiptap/extension-table-header`, `@tiptap/extension-table-row`, `@tiptap/extension-task-item`, `@tiptap/extension-task-list` |
| `tiptap-markdown` | 0.9.0 | MIT | https://github.com/aguingand/tiptap-markdown | Markdown serialization extension for Tiptap |
| `turndown` | 7.2.5 | MIT | https://github.com/mixmark-io/turndown | HTML-to-Markdown converter |
| `katex` | 0.18.10 | MIT | https://github.com/KaTeX/KaTeX | Fast math typesetting library |
| `diff` | 9.0.0 | BSD-3-Clause | https://github.com/kpdecker/jsdiff | JavaScript text differencing |
| `dompurify` | 3.5.1 | Apache-2.0 | https://github.com/cure53/DOMPurify | Selected under `Apache-2.0` from dual license `Apache-2.0 OR MPL-2.0` |
| `isomorphic-dompurify` | 4.10.0 | MIT | https://github.com/kkomelin/isomorphic-dompurify | Isomorphic wrapper for DOMPurify |

## 3. Document Processing & OCR

| Package | Version | License (SPDX) | Repository / Website | Notes |
| --- | --- | --- | --- | --- |
| `pdfjs-dist` | 6.5.438 | Apache-2.0 | https://github.com/mozilla/pdf.js | PDF parsing and rendering engine |
| `pdf-lib` | 1.17.1 | MIT | https://github.com/Hopding/pdf-lib | Create and modify PDF documents |
| `mammoth` | 1.13.1 | BSD-2-Clause | https://github.com/mwilliamson/mammoth.js | DOCX to HTML/text conversion |
| `xlsx` (SheetJS Community Edition) | 0.18.5 | Apache-2.0 | https://github.com/SheetJS/sheetjs | Spreadsheet parser and writer |
| `jszip` | 3.10.2 | MIT | https://github.com/Stuk/jszip | Selected under `MIT` from dual license `MIT OR GPL-3.0-or-later` |
| `tesseract.js` | 7.0.0 | Apache-2.0 | https://github.com/naptha/tesseract.js | Pure JavaScript OCR engine |

## 4. AI SDKs & Runtimes

| Package | Version | License (SPDX) | Repository / Website | Notes |
| --- | --- | --- | --- | --- |
| `@google/genai` | 2.32.0 | Apache-2.0 | https://github.com/googleapis/js-genai | Official Google GenAI JavaScript/TypeScript SDK |
| `@mlc-ai/web-llm` | 0.2.89 | Apache-2.0 | https://github.com/mlc-ai/web-llm | In-browser WebGPU LLM inference engine |
| Ollama integration | Local Runtime | MIT | https://github.com/ollama/ollama | Local LLM server API integration |

## 5. Server & Build Tooling

| Package | Version | License (SPDX) | Repository / Website | Notes |
| --- | --- | --- | --- | --- |
| `express` | 4.22.3 | MIT | https://github.com/expressjs/express | Web application server framework |
| `compression` | 1.8.2 | MIT | https://github.com/expressjs/compression | HTTP compression middleware |
| `dotenv` | 17.4.2 | BSD-2-Clause | https://github.com/motdotla/dotenv | Environment variable loader |
| `vite` | 6.4.6 | MIT | https://github.com/vitejs/vite | Frontend build tool and dev server |
| `@vitejs/plugin-react` | 5.2.0 | MIT | https://github.com/vitejs/vite-plugin-react | Official React plugin for Vite |
| `vite-plugin-pwa` | 2.0.0 | MIT | https://github.com/vite-pwa/vite-plugin-pwa | Zero-config PWA plugin for Vite |
| `esbuild` | 0.25.12 | MIT | https://github.com/evanw/esbuild | JavaScript/TypeScript bundler |
| `autoprefixer` | 10.4.21 | MIT | https://github.com/postcss/autoprefixer | PostCSS vendor prefix plugin |
| `typescript` | 5.8.3 | Apache-2.0 | https://github.com/microsoft/TypeScript | Typed superset of JavaScript |

## 6. Web Fonts

| Font Family | License (SPDX) | Source / Repository | Notes |
| --- | --- | --- | --- |
| `Pretendard` | OFL-1.1 | https://github.com/orioncactus/pretendard | Korean & Latin system-style sans-serif typeface |
| `Inter` | OFL-1.1 | https://github.com/rsms/inter | UI sans-serif typeface designed for screens |
| `JetBrains Mono` | OFL-1.1 | https://github.com/JetBrains/JetBrainsMono | Monospace typeface for code and technical data |
| `Noto Serif KR` | OFL-1.1 | https://fonts.google.com/noto/specimen/Noto+Serif+KR | Korean serif typeface for long-form reading |

---

## Infrastructure & External Services

AI Podium may connect to the following external infrastructure and API providers when configured or deployed. These services are governed by their respective terms of service and privacy policies rather than open-source software licenses:

- **Cloudflare Workers & Cloudflare D1** (https://www.cloudflare.com) — Edge compute runtime and serverless SQLite database used for optional cloud hosting, proxy routing, and workspace sync endpoints.
- **Google Gemini API / OAuth** (https://ai.google.dev) — Cloud generative AI inference (BYOK API key) and optional Google Drive / OAuth integration.
- **GitHub REST API** (https://docs.github.com/en/rest) — Optional repository synchronization and document backup integration.

---

## Standard License Texts

### MIT License

```text
MIT License

Copyright (c) <year> <copyright holders>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### ISC License

```text
ISC License

Copyright (c) <year> <copyright holders>

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The MIT License (MIT) (for portions derived from Feather)

Copyright (c) 2013-2023 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### BSD-2-Clause License

```text
Copyright (c) <year>, <copyright holders>
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met: 

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer. 
2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution. 

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause License

```text
BSD 3-Clause License

Copyright (c) <year>, <copyright holders>
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### Apache License 2.0

```text
Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

### SIL Open Font License 1.1 (OFL-1.1)

```text
SIL Open Font License 1.1 (OFL-1.1)
Official full text: https://openfontlicense.org/open-font-license-official-text/
SPDX identifier: https://spdx.org/licenses/OFL-1.1.html

This Font Software is licensed under the SIL Open Font License, Version 1.1.
Permission is granted, free of charge, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font Software, subject to:
1) Neither the Font Software nor any of its individual components, in Original or
   Modified Versions, may be sold by itself.
2) Original or Modified Versions of the Font Software may be bundled, redistributed
   and/or sold with any software, provided that each copy contains the above copyright
   notice and this license.
3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless
   explicit written permission is granted by the corresponding Copyright Holder.
4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall
   not be used to promote, endorse or advertise any Modified Version, except to
   acknowledge the contribution(s) or with explicit written permission.
5) The Font Software, modified or unmodified, in part or in whole, must be distributed
   entirely under this license, and must not be distributed under any other license.

THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
```
