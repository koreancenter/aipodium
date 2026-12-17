export type LicenseSpdxId =
  | 'MIT'
  | 'ISC'
  | 'BSD-2-Clause'
  | 'BSD-3-Clause'
  | 'Apache-2.0'
  | 'OFL-1.1';

export type OpenSourceCategoryId =
  | 'core-ui'
  | 'editor'
  | 'document-ocr'
  | 'ai-sdk'
  | 'tooling'
  | 'fonts';

export interface LicenseTextEntry {
  spdx: LicenseSpdxId;
  name: string;
  officialUrl: string;
  text: string;
}

export interface OpenSourcePackageNotice {
  name: string;
  version: string;
  spdx: LicenseSpdxId;
  licenseKey: LicenseSpdxId;
  category: OpenSourceCategoryId;
  repositoryUrl: string;
  description: string;
  licenseNote?: string;
}

export interface InfrastructureServiceNotice {
  name: string;
  role: string;
  url: string;
  termsUrl: string;
  description: string;
}

export interface OpenSourceCategoryMeta {
  id: OpenSourceCategoryId;
  label: string;
}

export const AI_PODIUM_LICENSE = {
  name: 'AI Podium',
  version: '0.1.0',
  spdx: 'MIT' as LicenseSpdxId,
  copyright: 'Copyright (c) 2026 AI Podium Contributors',
  summary: 'AI Podium 소스 코드는 MIT 라이선스 하에 배포되며, 저작권 고지와 허가 고지를 유지하는 조건으로 자유롭게 사용·수정·배포할 수 있습니다.',
  licenseText: "MIT License\n\nCopyright (c) 2026 AI Podium Contributors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.",
} as const;

export const OPEN_SOURCE_CATEGORIES: readonly OpenSourceCategoryMeta[] = [
  { id: 'core-ui', label: '코어 UI 및 시각화' },
  { id: 'editor', label: '편집기·마크다운·보안' },
  { id: 'document-ocr', label: '문서 처리 및 OCR' },
  { id: 'ai-sdk', label: 'AI SDK 및 런타임' },
  { id: 'tooling', label: '서버 및 빌드 도구' },
  { id: 'fonts', label: '웹 글꼴' },
] as const;

export const LICENSE_TEXTS: Record<LicenseSpdxId, LicenseTextEntry> = {
  "MIT": {
    "spdx": "MIT",
    "name": "MIT License",
    "officialUrl": "https://spdx.org/licenses/MIT.html",
    "text": "MIT License\n\nCopyright (c) <year> <copyright holders>\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE."
  },
  "ISC": {
    "spdx": "ISC",
    "name": "ISC License",
    "officialUrl": "https://spdx.org/licenses/ISC.html",
    "text": "ISC License\n\nCopyright (c) <year> <copyright holders>\n\nPermission to use, copy, modify, and/or distribute this software for any\npurpose with or without fee is hereby granted, provided that the above\ncopyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\" AND THE AUTHOR DISCLAIMS ALL WARRANTIES\nWITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF\nMERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR\nANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES\nWHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN\nACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF\nOR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.\n\n---\n\nThe MIT License (MIT) (for portions derived from Feather)\n\nCopyright (c) 2013-2023 Cole Bemis\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE."
  },
  "BSD-2-Clause": {
    "spdx": "BSD-2-Clause",
    "name": "BSD 2-Clause License",
    "officialUrl": "https://spdx.org/licenses/BSD-2-Clause.html",
    "text": "Copyright (c) <year>, <copyright holders>\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that the following conditions are met: \n\n1. Redistributions of source code must retain the above copyright notice, this\n   list of conditions and the following disclaimer. \n2. Redistributions in binary form must reproduce the above copyright notice,\n   this list of conditions and the following disclaimer in the documentation\n   and/or other materials provided with the distribution. \n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS \"AS IS\" AND\nANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED\nWARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE\nDISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR\nANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES\n(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;\nLOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND\nON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT\n(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS\nSOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE."
  },
  "BSD-3-Clause": {
    "spdx": "BSD-3-Clause",
    "name": "BSD 3-Clause License",
    "officialUrl": "https://spdx.org/licenses/BSD-3-Clause.html",
    "text": "BSD 3-Clause License\n\nCopyright (c) <year>, <copyright holders>\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that the following conditions are met:\n\n1. Redistributions of source code must retain the above copyright notice, this\n   list of conditions and the following disclaimer.\n\n2. Redistributions in binary form must reproduce the above copyright notice,\n   this list of conditions and the following disclaimer in the documentation\n   and/or other materials provided with the distribution.\n\n3. Neither the name of the copyright holder nor the names of its\n   contributors may be used to endorse or promote products derived from\n   this software without specific prior written permission.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS \"AS IS\"\nAND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE\nIMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE\nDISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE\nFOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL\nDAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR\nSERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER\nCAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,\nOR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE\nOF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE."
  },
  "Apache-2.0": {
    "spdx": "Apache-2.0",
    "name": "Apache License 2.0",
    "officialUrl": "https://spdx.org/licenses/Apache-2.0.html",
    "text": "Apache License\n                           Version 2.0, January 2004\n                        http://www.apache.org/licenses/\n\n   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION\n\n   1. Definitions.\n\n      \"License\" shall mean the terms and conditions for use, reproduction,\n      and distribution as defined by Sections 1 through 9 of this document.\n\n      \"Licensor\" shall mean the copyright owner or entity authorized by\n      the copyright owner that is granting the License.\n\n      \"Legal Entity\" shall mean the union of the acting entity and all\n      other entities that control, are controlled by, or are under common\n      control with that entity. For the purposes of this definition,\n      \"control\" means (i) the power, direct or indirect, to cause the\n      direction or management of such entity, whether by contract or\n      otherwise, or (ii) ownership of fifty percent (50%) or more of the\n      outstanding shares, or (iii) beneficial ownership of such entity.\n\n      \"You\" (or \"Your\") shall mean an individual or Legal Entity\n      exercising permissions granted by this License.\n\n      \"Source\" form shall mean the preferred form for making modifications,\n      including but not limited to software source code, documentation\n      source, and configuration files.\n\n      \"Object\" form shall mean any form resulting from mechanical\n      transformation or translation of a Source form, including but\n      not limited to compiled object code, generated documentation,\n      and conversions to other media types.\n\n      \"Work\" shall mean the work of authorship, whether in Source or\n      Object form, made available under the License, as indicated by a\n      copyright notice that is included in or attached to the work\n      (an example is provided in the Appendix below).\n\n      \"Derivative Works\" shall mean any work, whether in Source or Object\n      form, that is based on (or derived from) the Work and for which the\n      editorial revisions, annotations, elaborations, or other modifications\n      represent, as a whole, an original work of authorship. For the purposes\n      of this License, Derivative Works shall not include works that remain\n      separable from, or merely link (or bind by name) to the interfaces of,\n      the Work and Derivative Works thereof.\n\n      \"Contribution\" shall mean any work of authorship, including\n      the original version of the Work and any modifications or additions\n      to that Work or Derivative Works thereof, that is intentionally\n      submitted to Licensor for inclusion in the Work by the copyright owner\n      or by an individual or Legal Entity authorized to submit on behalf of\n      the copyright owner. For the purposes of this definition, \"submitted\"\n      means any form of electronic, verbal, or written communication sent\n      to the Licensor or its representatives, including but not limited to\n      communication on electronic mailing lists, source code control systems,\n      and issue tracking systems that are managed by, or on behalf of, the\n      Licensor for the purpose of discussing and improving the Work, but\n      excluding communication that is conspicuously marked or otherwise\n      designated in writing by the copyright owner as \"Not a Contribution.\"\n\n      \"Contributor\" shall mean Licensor and any individual or Legal Entity\n      on behalf of whom a Contribution has been received by Licensor and\n      subsequently incorporated within the Work.\n\n   2. Grant of Copyright License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide, non-exclusive, no-charge, royalty-free, irrevocable\n      copyright license to reproduce, prepare Derivative Works of,\n      publicly display, publicly perform, sublicense, and distribute the\n      Work and such Derivative Works in Source or Object form.\n\n   3. Grant of Patent License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide, non-exclusive, no-charge, royalty-free, irrevocable\n      (except as stated in this section) patent license to make, have made,\n      use, offer to sell, sell, import, and otherwise transfer the Work,\n      where such license applies only to those patent claims licensable\n      by such Contributor that are necessarily infringed by their\n      Contribution(s) alone or by combination of their Contribution(s)\n      with the Work to which such Contribution(s) was submitted. If You\n      institute patent litigation against any entity (including a\n      cross-claim or counterclaim in a lawsuit) alleging that the Work\n      or a Contribution incorporated within the Work constitutes direct\n      or contributory patent infringement, then any patent licenses\n      granted to You under this License for that Work shall terminate\n      as of the date such litigation is filed.\n\n   4. Redistribution. You may reproduce and distribute copies of the\n      Work or Derivative Works thereof in any medium, with or without\n      modifications, and in Source or Object form, provided that You\n      meet the following conditions:\n\n      (a) You must give any other recipients of the Work or\n          Derivative Works a copy of this License; and\n\n      (b) You must cause any modified files to carry prominent notices\n          stating that You changed the files; and\n\n      (c) You must retain, in the Source form of any Derivative Works\n          that You distribute, all copyright, patent, trademark, and\n          attribution notices from the Source form of the Work,\n          excluding those notices that do not pertain to any part of\n          the Derivative Works; and\n\n      (d) If the Work includes a \"NOTICE\" text file as part of its\n          distribution, then any Derivative Works that You distribute must\n          include a readable copy of the attribution notices contained\n          within such NOTICE file, excluding those notices that do not\n          pertain to any part of the Derivative Works, in at least one\n          of the following places: within a NOTICE text file distributed\n          as part of the Derivative Works; within the Source form or\n          documentation, if provided along with the Derivative Works; or,\n          within a display generated by the Derivative Works, if and\n          wherever such third-party notices normally appear. The contents\n          of the NOTICE file are for informational purposes only and\n          do not modify the License. You may add Your own attribution\n          notices within Derivative Works that You distribute, alongside\n          or as an addendum to the NOTICE text from the Work, provided\n          that such additional attribution notices cannot be construed\n          as modifying the License.\n\n      You may add Your own copyright statement to Your modifications and\n      may provide additional or different license terms and conditions\n      for use, reproduction, or distribution of Your modifications, or\n      for any such Derivative Works as a whole, provided Your use,\n      reproduction, and distribution of the Work otherwise complies with\n      the conditions stated in this License.\n\n   5. Submission of Contributions. Unless You explicitly state otherwise,\n      any Contribution intentionally submitted for inclusion in the Work\n      by You to the Licensor shall be under the terms and conditions of\n      this License, without any additional terms or conditions.\n      Notwithstanding the above, nothing herein shall supersede or modify\n      the terms of any separate license agreement you may have executed\n      with Licensor regarding such Contributions.\n\n   6. Trademarks. This License does not grant permission to use the trade\n      names, trademarks, service marks, or product names of the Licensor,\n      except as required for reasonable and customary use in describing the\n      origin of the Work and reproducing the content of the NOTICE file.\n\n   7. Disclaimer of Warranty. Unless required by applicable law or\n      agreed to in writing, Licensor provides the Work (and each\n      Contributor provides its Contributions) on an \"AS IS\" BASIS,\n      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or\n      implied, including, without limitation, any warranties or conditions\n      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A\n      PARTICULAR PURPOSE. You are solely responsible for determining the\n      appropriateness of using or redistributing the Work and assume any\n      risks associated with Your exercise of permissions under this License.\n\n   8. Limitation of Liability. In no event and under no legal theory,\n      whether in tort (including negligence), contract, or otherwise,\n      unless required by applicable law (such as deliberate and grossly\n      negligent acts) or agreed to in writing, shall any Contributor be\n      liable to You for damages, including any direct, indirect, special,\n      incidental, or consequential damages of any character arising as a\n      result of this License or out of the use or inability to use the\n      Work (including but not limited to damages for loss of goodwill,\n      work stoppage, computer failure or malfunction, or any and all\n      other commercial damages or losses), even if such Contributor\n      has been advised of the possibility of such damages.\n\n   9. Accepting Warranty or Additional Liability. While redistributing\n      the Work or Derivative Works thereof, You may choose to offer,\n      and charge a fee for, acceptance of support, warranty, indemnity,\n      or other liability obligations and/or rights consistent with this\n      License. However, in accepting such obligations, You may act only\n      on Your own behalf and on Your sole responsibility, not on behalf\n      of any other Contributor, and only if You agree to indemnify,\n      defend, and hold each Contributor harmless for any liability\n      incurred by, or claims asserted against, such Contributor by reason\n      of your accepting any such warranty or additional liability.\n\n   END OF TERMS AND CONDITIONS\n\n   APPENDIX: How to apply the Apache License to your work.\n\n      To apply the Apache License to your work, attach the following\n      boilerplate notice, with the fields enclosed by brackets \"[]\"\n      replaced with your own identifying information. (Don't include\n      the brackets!)  The text should be enclosed in the appropriate\n      comment syntax for the file format. We also recommend that a\n      file or class name and description of purpose be included on the\n      same \"printed page\" as the copyright notice for easier\n      identification within third-party archives.\n\n   Copyright [yyyy] [name of copyright owner]\n\n   Licensed under the Apache License, Version 2.0 (the \"License\");\n   you may not use this file except in compliance with the License.\n   You may obtain a copy of the License at\n\n       http://www.apache.org/licenses/LICENSE-2.0\n\n   Unless required by applicable law or agreed to in writing, software\n   distributed under the License is distributed on an \"AS IS\" BASIS,\n   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.\n   See the License for the specific language governing permissions and\n   limitations under the License."
  },
  "OFL-1.1": {
    "spdx": "OFL-1.1",
    "name": "SIL Open Font License 1.1",
    "officialUrl": "https://spdx.org/licenses/OFL-1.1.html",
    "text": "SIL Open Font License 1.1 (OFL-1.1)\nOfficial full text: https://openfontlicense.org/open-font-license-official-text/\nSPDX identifier: https://spdx.org/licenses/OFL-1.1.html\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\nPermission is granted, free of charge, to use, study, copy, merge, embed, modify,\nredistribute, and sell modified and unmodified copies of the Font Software, subject to:\n1) Neither the Font Software nor any of its individual components, in Original or\n   Modified Versions, may be sold by itself.\n2) Original or Modified Versions of the Font Software may be bundled, redistributed\n   and/or sold with any software, provided that each copy contains the above copyright\n   notice and this license.\n3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless\n   explicit written permission is granted by the corresponding Copyright Holder.\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall\n   not be used to promote, endorse or advertise any Modified Version, except to\n   acknowledge the contribution(s) or with explicit written permission.\n5) The Font Software, modified or unmodified, in part or in whole, must be distributed\n   entirely under this license, and must not be distributed under any other license.\n\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED."
  }
};

export const THIRD_PARTY_LICENSES: readonly OpenSourcePackageNotice[] = [
  {
    "name": "react",
    "version": "19.3.1",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/facebook/react",
    "description": "선언형 사용자 인터페이스 라이브러리"
  },
  {
    "name": "react-dom",
    "version": "19.3.1",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/facebook/react",
    "description": "React 브라우저 DOM 렌더러"
  },
  {
    "name": "tailwindcss",
    "version": "4.3.5",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/tailwindlabs/tailwindcss",
    "description": "유틸리티 우선 CSS 스타일링 프레임워크"
  },
  {
    "name": "@tailwindcss/vite",
    "version": "4.3.5",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/tailwindlabs/tailwindcss",
    "description": "Tailwind CSS Vite 빌드 통합 플러그인"
  },
  {
    "name": "lucide-react",
    "version": "0.546.0",
    "spdx": "ISC",
    "licenseKey": "ISC",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/lucide-icons/lucide",
    "licenseNote": "일부 아이콘은 Feather Icons의 MIT 라이선스가 함께 적용됩니다.",
    "description": "벡터 인터페이스 아이콘 세트"
  },
  {
    "name": "motion",
    "version": "12.43.0",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/motiondivision/motion",
    "description": "React 모션 및 전환 애니메이션 엔진"
  },
  {
    "name": "recharts",
    "version": "3.11.3",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "core-ui",
    "repositoryUrl": "https://github.com/recharts/recharts",
    "description": "조합형 데이터 차트 시각화 라이브러리"
  },
  {
    "name": "@tiptap/*",
    "version": "3.35.2",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "editor",
    "repositoryUrl": "https://github.com/ueberdosis/tiptap",
    "licenseNote": "react, starter-kit, pm, placeholder, table, task-list 확장 패키지 포함",
    "description": "모듈형 리치 텍스트 문서 편집기 코어"
  },
  {
    "name": "tiptap-markdown",
    "version": "0.9.0",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "editor",
    "repositoryUrl": "https://github.com/aguingand/tiptap-markdown",
    "description": "Tiptap 마크다운 직렬화 확장"
  },
  {
    "name": "turndown",
    "version": "7.2.5",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "editor",
    "repositoryUrl": "https://github.com/mixmark-io/turndown",
    "description": "HTML 문서를 마크다운으로 변환"
  },
  {
    "name": "katex",
    "version": "0.18.10",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "editor",
    "repositoryUrl": "https://github.com/KaTeX/KaTeX",
    "description": "고속 수식 조판 렌더링 엔진"
  },
  {
    "name": "diff",
    "version": "9.0.0",
    "spdx": "BSD-3-Clause",
    "licenseKey": "BSD-3-Clause",
    "category": "editor",
    "repositoryUrl": "https://github.com/kpdecker/jsdiff",
    "description": "텍스트 변경 이력 비교 엔진"
  },
  {
    "name": "dompurify",
    "version": "3.5.1",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "editor",
    "repositoryUrl": "https://github.com/cure53/DOMPurify",
    "licenseNote": "Apache-2.0 또는 MPL-2.0 이중 라이선스 중 Apache-2.0을 선택 적용합니다.",
    "description": "XSS 방어용 HTML 정제 라이브러리"
  },
  {
    "name": "isomorphic-dompurify",
    "version": "4.10.0",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "editor",
    "repositoryUrl": "https://github.com/kkomelin/isomorphic-dompurify",
    "description": "브라우저·서버 겸용 DOMPurify 래퍼"
  },
  {
    "name": "pdfjs-dist",
    "version": "6.5.438",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "document-ocr",
    "repositoryUrl": "https://github.com/mozilla/pdf.js",
    "description": "PDF 문서 파싱 및 캔버스 렌더링"
  },
  {
    "name": "pdf-lib",
    "version": "1.17.1",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "document-ocr",
    "repositoryUrl": "https://github.com/Hopding/pdf-lib",
    "description": "PDF 문서 생성 및 편집 유틸리티"
  },
  {
    "name": "mammoth",
    "version": "1.13.1",
    "spdx": "BSD-2-Clause",
    "licenseKey": "BSD-2-Clause",
    "category": "document-ocr",
    "repositoryUrl": "https://github.com/mwilliamson/mammoth.js",
    "description": "DOCX 문서를 HTML과 텍스트로 변환"
  },
  {
    "name": "xlsx",
    "version": "0.18.5",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "document-ocr",
    "repositoryUrl": "https://github.com/SheetJS/sheetjs",
    "licenseNote": "SheetJS Community Edition",
    "description": "스프레드시트 파싱 및 내보내기"
  },
  {
    "name": "jszip",
    "version": "3.10.2",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "document-ocr",
    "repositoryUrl": "https://github.com/Stuk/jszip",
    "licenseNote": "MIT 또는 GPL-3.0-or-later 이중 라이선스 중 MIT를 선택 적용합니다.",
    "description": "ZIP 아카이브 생성 및 압축 해제"
  },
  {
    "name": "tesseract.js",
    "version": "7.0.0",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "document-ocr",
    "repositoryUrl": "https://github.com/naptha/tesseract.js",
    "description": "브라우저 내 광학 문자 인식 엔진"
  },
  {
    "name": "@google/genai",
    "version": "2.32.0",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "ai-sdk",
    "repositoryUrl": "https://github.com/googleapis/js-genai",
    "description": "Google Gemini 공식 JavaScript SDK"
  },
  {
    "name": "@mlc-ai/web-llm",
    "version": "0.2.89",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "ai-sdk",
    "repositoryUrl": "https://github.com/mlc-ai/web-llm",
    "description": "브라우저 WebGPU 기반 로컬 추론 런타임"
  },
  {
    "name": "Ollama 연동",
    "version": "로컬 런타임",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "ai-sdk",
    "repositoryUrl": "https://github.com/ollama/ollama",
    "description": "로컬 Ollama 언어 모델 서버 연동 인터페이스"
  },
  {
    "name": "express",
    "version": "4.22.3",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/expressjs/express",
    "description": "Node.js 웹 애플리케이션 서버"
  },
  {
    "name": "compression",
    "version": "1.8.2",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/expressjs/compression",
    "description": "HTTP 응답 압축 미들웨어"
  },
  {
    "name": "dotenv",
    "version": "17.4.2",
    "spdx": "BSD-2-Clause",
    "licenseKey": "BSD-2-Clause",
    "category": "tooling",
    "repositoryUrl": "https://github.com/motdotla/dotenv",
    "description": "환경 변수 설정 파일 로더"
  },
  {
    "name": "vite",
    "version": "6.4.6",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/vitejs/vite",
    "description": "프론트엔드 개발 서버 및 번들러"
  },
  {
    "name": "@vitejs/plugin-react",
    "version": "5.2.0",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/vitejs/vite-plugin-react",
    "description": "Vite 공식 React 통합 플러그인"
  },
  {
    "name": "vite-plugin-pwa",
    "version": "2.0.0",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/vite-pwa/vite-plugin-pwa",
    "description": "오프라인 프로그레시브 웹 앱 빌드 플러그인"
  },
  {
    "name": "esbuild",
    "version": "0.25.12",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/evanw/esbuild",
    "description": "고속 JavaScript 및 TypeScript 번들러"
  },
  {
    "name": "autoprefixer",
    "version": "10.4.21",
    "spdx": "MIT",
    "licenseKey": "MIT",
    "category": "tooling",
    "repositoryUrl": "https://github.com/postcss/autoprefixer",
    "description": "CSS 브라우저 접두사 자동 부여 도구"
  },
  {
    "name": "typescript",
    "version": "5.8.3",
    "spdx": "Apache-2.0",
    "licenseKey": "Apache-2.0",
    "category": "tooling",
    "repositoryUrl": "https://github.com/microsoft/TypeScript",
    "description": "정적 타입 검사 및 컴파일러"
  },
  {
    "name": "Pretendard",
    "version": "웹 글꼴",
    "spdx": "OFL-1.1",
    "licenseKey": "OFL-1.1",
    "category": "fonts",
    "repositoryUrl": "https://github.com/orioncactus/pretendard",
    "description": "한글·영문 본문용 산세리프 글꼴"
  },
  {
    "name": "Inter",
    "version": "웹 글꼴",
    "spdx": "OFL-1.1",
    "licenseKey": "OFL-1.1",
    "category": "fonts",
    "repositoryUrl": "https://github.com/rsms/inter",
    "description": "화면 가독성에 최적화된 인터페이스 산세리프 글꼴"
  },
  {
    "name": "JetBrains Mono",
    "version": "웹 글꼴",
    "spdx": "OFL-1.1",
    "licenseKey": "OFL-1.1",
    "category": "fonts",
    "repositoryUrl": "https://github.com/JetBrains/JetBrainsMono",
    "description": "코드 및 메타데이터 표기용 고정폭 글꼴"
  },
  {
    "name": "Noto Serif KR",
    "version": "웹 글꼴",
    "spdx": "OFL-1.1",
    "licenseKey": "OFL-1.1",
    "category": "fonts",
    "repositoryUrl": "https://fonts.google.com/noto/specimen/Noto+Serif+KR",
    "description": "장문 편집 및 출판 미리보기용 한글 세리프 글꼴"
  }
];

export const INFRASTRUCTURE_SERVICES: readonly InfrastructureServiceNotice[] = [
  {
    "name": "Cloudflare Workers & Cloudflare D1",
    "role": "엣지 호스팅 및 선택적 동기화",
    "url": "https://www.cloudflare.com",
    "termsUrl": "https://www.cloudflare.com/terms/",
    "description": "배포 환경의 엣지 런타임, 보안 프록시 라우팅 및 선택적 서버리스 데이터베이스 인프라를 제공합니다."
  },
  {
    "name": "Google Gemini API & OAuth",
    "role": "클라우드 AI 추론 및 드라이브 연동",
    "url": "https://ai.google.dev",
    "termsUrl": "https://ai.google.dev/gemini-api/terms",
    "description": "사용자 개인 API 키 기반의 클라우드 생성형 AI 호출 및 선택적 Google Drive 인증 연동에 사용됩니다."
  },
  {
    "name": "GitHub REST API",
    "role": "저장소 백업 및 문서 동기화",
    "url": "https://docs.github.com/en/rest",
    "termsUrl": "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service",
    "description": "사용자가 연결한 GitHub 저장소와의 마크다운 문서 동기화 및 백업 기능에 사용됩니다."
  }
];
