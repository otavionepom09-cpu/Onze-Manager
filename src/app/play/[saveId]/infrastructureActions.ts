'use server'

import { expandStadiumAction } from './finances/actions'

export async function expandStadium(saveId: string) {
  return expandStadiumAction(saveId)
}
