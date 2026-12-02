const formatTime = (milliseconds) =>
{
    if(milliseconds === null || typeof milliseconds !== 'number' || !Number.isFinite(milliseconds))
        return '--:--.---'

    const safeMilliseconds = Math.max(0, Math.floor(milliseconds))
    const minutes = Math.floor(safeMilliseconds / 60000)
    const seconds = Math.floor((safeMilliseconds % 60000) / 1000)
    const millis = safeMilliseconds % 1000

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

export class RaceHUD
{
    constructor(parent = document.querySelector('.game'))
    {
        this.root = document.createElement('section')
        this.root.className = 'race-hud'
        this.root.setAttribute('aria-live', 'polite')
        this.root.setAttribute('aria-label', 'Race information')

        this.title = this.createElement('div', 'race-hud__title', 'TIME TRIAL')
        this.lap = this.createElement('div', 'race-hud__lap', 'LAP 01 / 03')
        this.timer = this.createElement('div', 'race-hud__timer', '00:00.000')
        this.best = this.createElement('div', 'race-hud__best', 'BEST  --:--.---')
        this.message = this.createElement('div', 'race-hud__message', 'T  START RACE')

        this.root.append(this.title, this.lap, this.timer, this.best, this.message)
        parent?.append(this.root)
    }

    createElement(tag, className, text)
    {
        const element = document.createElement(tag)
        element.className = className
        element.textContent = text
        return element
    }

    setMessage(message)
    {
        this.message.textContent = message
    }

    update(snapshot)
    {
        if(!snapshot)
        {
            this.lap.textContent = 'LAP 01 / 03'
            this.timer.textContent = '00:00.000'
            this.best.textContent = 'BEST  --:--.---'
            return
        }

        this.lap.textContent = `LAP ${String(snapshot.currentLap).padStart(2, '0')} / ${String(snapshot.totalLaps).padStart(2, '0')}`
        this.timer.textContent = formatTime(
            snapshot.state === 'running'
                ? snapshot.currentLapElapsedMs
                : snapshot.elapsedMs,
        )
        this.best.textContent = `BEST  ${formatTime(snapshot.bestLapMs)}`

        if(snapshot.state === 'finished')
            this.setMessage('FINISHED  ·  Y  RESTART')
        else if(snapshot.state === 'running')
            this.setMessage('Y  RESTART RACE')
        else
            this.setMessage('T  START RACE')
    }

    dispose()
    {
        this.root.remove()
    }
}
