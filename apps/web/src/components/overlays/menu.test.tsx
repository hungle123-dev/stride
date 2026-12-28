import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Menu } from './menu.tsx'

const opened = () => screen.getByRole('group').hasAttribute('open')

describe('Menu', () => {
  it('WEB-01: closes on Escape (returning focus) and on a click outside', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Menu trigger="Tài khoản">
          <button type="button">Đơn hàng</button>
        </Menu>
        <p>Ngoài menu</p>
      </>,
    )
    const trigger = screen.getByText('Tài khoản')

    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(opened()).toBe(false)
    expect(trigger.closest('summary')).toHaveFocus()

    await user.click(trigger)
    expect(opened()).toBe(true)
    await user.click(screen.getByText('Ngoài menu'))
    expect(opened()).toBe(false)
  })
})
