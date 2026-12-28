import type * as T from 'three'
/** Wohin gehört ein Ausrüstungsteil? An Kopf oder Brust, damit es sich beim Gehen, Ducken und Umschauen mitbewegt. Gerechnet wird trotzdem in Koordinaten der ganzen, stehenden Figur.
 *  Figuren ohne Skelett bewegen Kopf und Brust nicht einzeln: dort ist es die ganze Figur. `m` darf auch die innere Gruppe sein (gleiche userData). */
export function halter(m: T.Object3D, wo: 'kopf' | 'brust', sonst: T.Object3D): T.Object3D { return m.userData.neu ? ((m.userData[wo === 'kopf' ? 'kopfHalt' : 'brustHalt'] as T.Object3D | undefined) ?? sonst) : sonst }
