// SPDX-License-Identifier: GPL-3.0-or-later
// Added to the first page of the colours helper, in place of Showcase/combined.mjs. That page soon leaves for the
// keyboard module, so it only opens the lasting helper window: without a showcase, and asked to open ChromaX.
import { state, openHelper } from './helper.mjs';
if (!(await state())?.helper) openHelper('?attach#open');
