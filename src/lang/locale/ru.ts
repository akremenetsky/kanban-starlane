// русский
import { Lang } from './en';

const lang: Partial<Lang> = {
  Build: 'Сборка',
  'What’s new in Kanban Starlane': 'Что нового в Kanban Starlane',
  'Goals and weekly focus': 'Цели и фокус недели',
  'AI secretary': 'AI-секретарь',
  'Set a goal and plan your week with cards from several boards. Look for the four-point star beside the new board button.':
    'Поставьте цель и составьте план на неделю из карточек разных досок. Открыть планирование можно по четырёхконечной звезде рядом с кнопкой создания доски.',
  'Prepare instructions for an optional assistant. Nothing is sent and no access is granted during setup.':
    'Подготовьте инструкции для AI-секретаря. При настройке плагин ничего не отправляет и не предоставляет доступ к хранилищу.',

  'Fix duplicate card IDs on this board before linking cards.':
    'Чтобы связать карточки, исправьте повторяющиеся ID на этой доске.',
  'Choose another board': 'Выбрать другую доску',
  'Choose a board': 'Выберите доску',
  'No other boards': 'Нет других досок',
  'Could not open this board': 'Не удалось открыть доску',
  'No matching cards on this board': 'На этой доске нет подходящих карточек',
  'Cannot move cards. Check card IDs and epic data on both boards to preserve cross-board links.':
    'Перенос остановлен. Чтобы сохранить междосочные связи, проверьте ID карточек и данные эпиков на обеих досках.',
  'Cannot update card links. Check the selected cards and the shared note.':
    'Не удалось обновить связи. Проверьте выбранные карточки и общую заметку.',
  'Cannot read the transfer log. Check both boards.':
    'Не удалось прочитать журнал переносов. Проверьте обе доски.',
  'Run Recover interrupted transfer to check unfinished board moves.':
    'Есть незавершённые переносы между досками. Выполните команду «Восстановить прерванный перенос».',
  'Recover interrupted transfer': 'Восстановить прерванный перенос',
  'No interrupted transfers.': 'Нет прерванных переносов.',
  'Close both boards first. Finish removes the original only if the saved copy and both versions match. Dismiss only clears the recovery entry.':
    'Сначала закройте обе доски. При завершении переноса оригинал удалится только после проверки копии и версий обеих досок. Кнопка «Скрыть» удаляет только запись о восстановлении.',
  'Finish transfer': 'Завершить перенос',
  'Transfer finished.': 'Перенос завершён.',
  'Cannot safely finish. Close both boards and check the files and planning folder.':
    'Не удалось безопасно завершить перенос. Закройте обе доски, проверьте файлы и папку планирования.',
  Dismiss: 'Скрыть',
  'Open Planning to review and retry the links.':
    'Откройте «Планирование», чтобы проверить и обновить связи.',
  'Check the paths before updating planning links.':
    'Проверьте пути перед обновлением связей в плане.',
  'Cannot verify the board. Check the files before retrying.':
    'Не удалось проверить доску. Проверьте файлы перед повторной попыткой.',
  'Recovery storage is unavailable. Check planning links before closing Obsidian.':
    'Хранилище восстановления недоступно. Проверьте связи в плане до закрытия Obsidian.',
  'Retry planning links': 'Обновить связи в плане',
  'Median lead time in calendar days': 'Медиана срока выполнения в календарных днях',
  'Completed cards with history': 'Завершённые карточки с историей',
  'Insufficient history': 'Недостаточно истории',
  'From creation to completion. Each planned card counts once.':
    'От создания до завершения. Каждая запланированная карточка учитывается один раз.',
  'Open cards without recorded activity for at least 7 days':
    'Открытые карточки без записей об активности 7 дней и дольше',
  'Last recorded activity': 'Последняя запись об активности',
  'Goal measurements': 'Измерения целей',
  'No measurement in this period': 'За этот период нет измерений',
  'No earlier measurement': 'Нет предыдущего измерения',
  'Carried over': 'Перенесено',
  'Reconsider unfinished work': 'Незавершённые задачи из прошлого плана',
  'Markdown report': 'Отчёт в Markdown',
  'Copy report': 'Скопировать отчёт',
  'Group by': 'Группировать по',
  'No recorded group': 'Группа не указана',
  'Days without a snapshot': 'Дней без снимка плана',
  'Counts refer to daily plans. Tag groups can overlap.':
    'Подсчёт по планам отдельных дней. У задачи может быть несколько тегов.',
  'Next adjustment': 'Что изменить в следующий раз',
  'No snapshots for this period.': 'За этот период нет снимков плана.',
  'Add to weekly focus': 'Добавить в фокус недели',
  'Remove from weekly focus': 'Убрать из фокуса недели',
  'Choose a goal': 'Выбрать цель',
  'Goal from epic': 'Цель эпика',
  'Card goal': 'Цель карточки',
  'Toggle weekly focus': 'Включить или выключить фокус недели',
  'Cannot identify this card': 'Не удалось определить карточку',
  'Could not update the plan': 'Не удалось обновить план',
  'Weekly focus only': 'Только фокус недели',
  'All goals': 'Все цели',
  'All epics': 'Все эпики',
  'More card details': 'Другие сведения о карточке',
  // Planning secretary
  'Dismiss recommendation': 'Скрыть рекомендацию',
  'Planning help': 'Помощь с планированием',
  'Replay the tour': 'Пройти обучение заново',
  'Set up a secretary': 'Настроить секретаря',
  'Welcome to Starlane. Explore a sample board in four steps.':
    'Добро пожаловать в Starlane. Знакомство с доской за четыре шага.',
  'Start tour': 'Начать обучение',
  'Skip tour': 'Пропустить',
  'Start with a card': 'Начни с карточки',
  'Add a card to a list, then drag it when work starts. Try the checkbox below.':
    'Добавь карточку в список и перетащи её, когда начнёшь работу. Попробуй поставить галочку в примере.',
  'Invite three testers': 'Пригласить трёх участников тестирования',
  'Connect your work': 'Свяжи задачи',
  'A linked list shows cards from another board. Its bottom stripe identifies the source. Use an epic for a project and a size for effort.':
    'Связанный список показывает карточки другой доски. Нижняя полоса обозначает источник. Эпик объединяет работу над проектом, а размер помогает оценить трудоёмкость.',
  'Prototype · Invite three testers · S': 'Прототип · Пригласить трёх участников тестирования · S',
  'Pick a weekly outcome': 'Выбери результат недели',
  'A goal tracks a result. A weekly focus selects actions that move it forward. Completing invitations does not guarantee feedback.':
    'Цель измеряет результат. Фокус недели помогает выбрать действия, которые к нему ведут. Отправленные приглашения ещё не гарантируют отзывы.',
  'Ten teams by March → five reviews this week → three invitations today':
    'Десять команд к марту → пять отзывов за неделю → три приглашения сегодня',
  'Review and adjust': 'Подведи итоги',
  'Compare the morning plan with unexpected work. Keep a note about what to change. An external secretary can help if you want.':
    'Сравни утренний план с неожиданными задачами. Запиши, что стоит изменить. Можно поручить разбор внешнему секретарю.',
  'Four planned tasks done, five added tasks done. Leave room for interruptions.':
    'Выполнено четыре плановые задачи и пять дополнительных. Оставь запас на срочные дела.',
  'Previous step': 'Назад',
  'Continue tour': 'Дальше',
  'Morning plan': 'План на утро',
  'Weekly focus': 'Фокус недели',
  'Weekly review': 'Обзор недели',
  'Period review': 'Итоги периода',
  'Use a separate agent': 'Использовать отдельного агента',
  'Check whether the provider can create or reuse a named agent. If unsupported, ask before using the current agent.':
    'Проверить, можно ли создать или выбрать агента по имени. Если такой возможности нет, спросить, продолжать ли с текущим агентом.',
  'Agent name': 'Имя агента',
  'Choose a separate name using letters, numbers, hyphens or underscores. Start with a letter or number.':
    'Выбери отдельное имя из латинских букв, цифр, дефисов и подчёркиваний. Начни с буквы или цифры.',
  'Current agent': 'Текущий агент',
  'Read-only': 'Только чтение',
  'Manual summary only': 'Только ручная сводка',
  'Ask first': 'Уточнить у меня',
  'Proposed reminders': 'Предлагаемые напоминания',
  'No reminders': 'Без напоминаний',
  Weekdays: 'По будням',
  'On Mondays': 'По понедельникам',
  'On Fridays': 'По пятницам',
  'Last day of each agreed period': 'В последний день каждого согласованного периода',
  'Board aliases do not grant access. Confirm permissions with your agent.':
    'Псевдонимы не дают доступа к доскам. Согласуй права с агентом.',
  'No boards selected. The agent can plan from a summary you provide.':
    'Доски не выбраны. Расскажи агенту о задачах, чтобы составить план.',
  'View instructions': 'Посмотреть инструкции',
  'External agent': 'Внешний агент',
  'Other agent': 'Другой агент',
  'Access profile': 'Уровень доступа',
  'Advisor asks before editing a task you specify. It cannot act on its own, edit goals or delete anything.':
    'Советник запрашивает подтверждение перед правкой задачи по вашей просьбе. Ему запрещено вносить изменения по своей инициативе, менять цели и удалять данные.',
  'Assistant edits tasks on request. It asks before making changes on its own, editing goals or deleting anything.':
    'Помощник меняет задачи по вашей просьбе. Для изменений по своей инициативе, правки целей и удаления данных он запрашивает подтверждение.',
  'Autonomous can change tasks and plans on its own. It asks before editing goals or deleting anything.':
    'Самостоятельный агент может менять задачи и планы по своей инициативе. Для правки целей и удаления данных он запрашивает подтверждение.',
  'Read-only applies to every profile. The agent may read approved sources and make suggestions. All edits and deletions are forbidden.':
    'Для всех профилей действует режим «Только чтение». Агент может читать разрешённые источники и давать рекомендации. Любые изменения и удаления запрещены.',
  Advisor: 'Советник',
  Assistant: 'Помощник',
  Autonomous: 'Самостоятельный',
  'Forbid all edits': 'Запретить все изменения',
  'Board aliases': 'Псевдонимы досок',
  'Leave blank for summaries only. Never include secrets or personal paths.':
    'Оставь пустым для работы по сводкам. Не указывай секреты и личные пути.',
  'The prompt cannot grant access or restrict raw file access. Configure scoped tools separately.':
    'Инструкция не даёт прав и не ограничивает прямой доступ к файлам. Настрой права инструментов отдельно.',
  'Choose suggested reminders. Disable all for manual planning.':
    'Выбери напоминания. Для ручного планирования отключи все.',
  'Time zone': 'Часовой пояс',
  'Private channel alias': 'Псевдоним личного канала',
  'Review the instructions and paste them into a private chat. Nothing has been sent or scheduled.':
    'Проверь инструкции и вставь их в личный чат с агентом. Отправки и запусков по расписанию пока нет.',
  'Agent instructions': 'Инструкции для агента',
  'First conversation with your secretary': 'Первый разговор с секретарём',
  'Copy first message': 'Скопировать первое сообщение',
  'First message': 'Первое сообщение',
  'Instructions copied. Paste them into a private chat before copying the first message.':
    'Инструкции скопированы. Сначала вставьте их в приватный чат, затем копируйте первое сообщение.',
  'Paste the instructions from the previous step into a private chat first.':
    'Сначала вставьте инструкции с предыдущего шага в приватный чат.',
  'After setup, choose whether to start now or later. If the chat does not open, select the agent above and send this message.':
    'После настройки выберите, когда начать планирование — сейчас или позже. Если чат не откроется, выберите указанного выше агента и отправьте ему это сообщение.',
  'Use the starlane-secretary skill.': 'Используй скилл starlane-secretary.',
  'If I have a plan, offer to resume it. Otherwise help me choose a goal, review an existing project or plan today.':
    'Если у меня уже есть план, предложи к нему вернуться. Иначе помоги выбрать цель, разобрать текущий проект или спланировать сегодняшний день.',
  'Copy instructions': 'Скопировать инструкции',
  Copied: 'Скопировано',
  'Copy the selected text manually.': 'Скопируй выделенный текст вручную.',
  'Verify a permitted board or summary, test private delivery and check the next run. Stop jobs and revoke access separately.':
    'Проверь доступ к выбранной доске или сводке, получи тестовое сообщение в личном канале и уточни время следующего запуска. Задания и доступ отключаются отдельно.',
  'Next step': 'Далее',
  'Check the time zone and reminder times.': 'Проверь часовой пояс и время напоминаний.',
  // Planning
  'Achieved on': 'Дата достижения',
  Achieved: 'Достигнута',
  Active: 'Активна',
  'Add measurement': 'Добавить измерение',
  'Edit outcome': 'Изменить результат',
  Workload: 'Нагрузка',
  'What would you like to achieve?': 'Чего вы хотите достичь?',
  'Add outcome': 'Добавить результат',
  'Added later': 'Добавлено позже',
  Area: 'Область',
  'Area name': 'Название области',
  'Available capacity in cards': 'Доступная нагрузка в карточках',
  Baseline: 'Начальное значение',
  Behind: 'Отставание',
  'Cannot read the planning note. Check its format.':
    'Не удалось прочитать заметку планирования. Проверьте формат.',
  Cards: 'Карточки',
  'Check the goal, its dates and parent.': 'Проверьте цель, её даты и родительскую цель.',
  'Choose a folder for Planning.md. Goals and plans work without an agent.':
    'Выберите папку для Planning.md. Цели и планы доступны без агента.',
  'Choose card': 'Выбрать карточку',
  Color: 'Цвет',
  Confidence: 'Уверенность',
  'Could not save. Check the values and reload if the note changed.':
    'Не удалось сохранить. Проверьте данные и перезагрузите изменённую заметку.',
  'Count as an event': 'Засчитывать как событие',
  'Create a goal in Planning first.': 'Сначала создайте цель в разделе планирования.',
  'Custom dates': 'Свой период',
  'Default goal period': 'Период цели по умолчанию',
  Dropped: 'Снята',
  'Edit goal': 'Изменить цель',
  'End date': 'Дата окончания',
  'Explain the score or decision.': 'Поясните оценку или принятое решение.',
  'Events per week': 'События за неделю',
  'First day of planning week': 'Начало недели планирования',
  Folder: 'Папка',
  Goals: 'Цели',
  'Half-year': 'Полугодие',
  High: 'Высокая',
  Icon: 'Значок',
  'In range': 'В пределах нормы',
  'Last activity': 'Последняя активность',
  Low: 'Низкая',
  'Maintain a range': 'Сохранять в пределах нормы',
  Maintenance: 'Поддержание',
  Maximum: 'Максимум',
  'Measurement date': 'Дата измерения',
  Measurements: 'Измерения',
  Medium: 'Средняя',
  Metric: 'Показатель',
  Milestone: 'Контрольная точка',
  Minimum: 'Минимум',
  Month: 'Месяц',
  'New area': 'Новая область',
  'New goal': 'Новая цель',
  'No day snapshots for this week.': 'Нет сохранённых планов за эту неделю.',
  None: 'Нет',
  Number: 'Число',
  'On track': 'По графику',
  'Open ended': 'Без срока',
  'Open planning': 'Открыть планирование',
  Outcome: 'Результат',
  'Outside range': 'Вне нормы',
  'Child goals': 'Дочерние цели',
  'Parent goal': 'Родительская цель',
  Paused: 'Приостановлена',
  Period: 'Период',
  Personal: 'Личное',
  'Edit week': 'Изменить неделю',
  'Show summary': 'К обзору',
  'No cards yet': 'Пока нет карточек',
  'Add your first outcome in Edit week.':
    'Нажмите «Изменить неделю», чтобы добавить первый результат.',
  'Pin week': 'Закрепить неделю',
  Planning: 'Планирование',
  'Planning is unavailable. Retry after refreshing.':
    'Планирование недоступно. Обновите и повторите.',
  'Estimated minutes': 'Оценка в минутах',
  'Points by scale': 'Баллы по шкалам',
  Quarter: 'Квартал',
  'Outcome goal': 'Цель результата',
  'Carry unfinished cards': 'Перенести незавершённые карточки',
  'Start with one to three outcomes.': 'Начните с одного–трёх результатов.',
  'Check this week': 'Проверить на этой неделе',
  'Goals without weekly cards': 'Цели без карточек на неделю',
  'No measurement for 7 days or more': 'Нет замеров 7 дней и дольше',
  'Epics without recorded activity for 7 days or more':
    'Эпики без зарегистрированной активности 7 дней и дольше',
  'No measurement yet': 'Замеров пока нет',
  Timer: 'Таймер',
  'Start timer': 'Запустить таймер',
  'Stop timer': 'Остановить таймер',
  'Timer started': 'Таймер запущен',
  'Timer stopped': 'Таймер остановлен',
  'Tracked time': 'Учтённое время',
  'Cards without recorded intervals': 'Карточки без записанных интервалов',
  'Unfinished timers': 'Незавершённые таймеры',
  'Cards with invalid timer events': 'Карточки с ошибками в записях таймера',
  'Only finished intervals on planned and added cards count. Overlaps count once.':
    'Учитываются завершённые интервалы на запланированных и добавленных карточках. Пересечения считаются один раз.',
  'Reconsider last week': 'Пересмотреть прошлую неделю',
  'Reference date': 'Опорная дата',
  'Remove direct link': 'Убрать прямую связь',
  'Remove from week': 'Убрать из недели',
  Reopened: 'Открыто снова',
  Review: 'Обзор',
  'Review or reason for stopping': 'Итог или причина отказа',
  'Review overdue': 'Пора подвести итоги',
  'Save review': 'Сохранить обзор',
  'Score (0–1)': 'Оценка (0–1)',
  'Set up planning': 'Настроить планирование',
  'Show linear pace': 'Показывать линейный темп',
  'This table shows cards from this board only. Switch to board or list view to see linked cards.':
    'В таблице видны только карточки этой доски. Чтобы увидеть связанные карточки, переключитесь на доску или список.',
  'Hiding planning controls keeps goals, weekly focus and daily tracking active.':
    'Если скрыть элементы планирования, цели, фокус недели и учёт изменений в плане дня продолжат работать.',
  'Show planning on cards': 'Показывать планирование на карточках',
  'Slightly behind': 'Небольшое отставание',
  'Start day': 'Начать день',
  Status: 'Состояние',
  'Suggested reserve': 'Рекомендуемый резерв',
  'Target must differ from baseline.': 'Целевое значение должно отличаться от начального.',
  Target: 'Плановое значение',
  'Weeks meeting target': 'Недель с выполненной нормой',
  'This week': 'На этой неделе',
  'Total completed': 'Всего выполнено',
  'Total events': 'События за весь период',
  'Try next week': 'Попробовать на следующей неделе',
  Unavailable: 'Недоступно',
  Unestimated: 'Без оценки',
  Unit: 'Единица измерения',
  Units: 'Единицы',
  Week: 'Неделя',
  'What changed?': 'Что изменилось?',
  Withdraw: 'Снять с плана',
  Withdrawn: 'Снято с плана',
  Year: 'Год',

  // main.ts
  'Open as kanban board': 'Открыть как Kanban-доску',
  'Create new board': 'Создать новую доску',
  'Archive completed cards in active board': 'Архивировать завершённые карточки в активной доске',
  'Error: current file is not a Kanban board': 'Ошибка: текущий файл не является Kanban-доской',
  'Convert empty note to Kanban': 'Конвертировать пустую заметку в Kanban',
  'Error: cannot create Kanban, the current note is not empty':
    'Ошибка: невозможно создать Kanban, текущая заметка не пуста',
  'New kanban board': 'Новая Kanban-доска',
  'Untitled Kanban': 'Безымянная Kanban-доска',
  'Toggle between Kanban and markdown mode': 'Переключиться между Kanban и markdown режимами',

  // KanbanView.tsx
  'Open as markdown': 'Открыть как markdown',
  'Open board settings': 'Открыть настройки доски',
  'Move completed cards to': 'Перемещать выполненные карточки в',
  'Keep in current list': 'Оставлять в текущем списке',
  'Keep archived tasks open': 'Сохранять незавершённые задачи в архиве открытыми',
  'Unfinished archived cards will no longer advance epics and may block tasks again.':
    'Незавершённые карточки в архиве перестанут увеличивать прогресс эпиков и могут снова блокировать задачи.',
  'Epics with lower progress': 'Эпики со снижением прогресса',
  'Additional blocked cards': 'Дополнительно заблокированные карточки',
  'Unchecked in archive': 'Без отметки в архиве',
  'Archive completed cards': 'Архивировать завершённые карточки',
  'Something went wrong': 'Что-то пошло не так',
  'You may wish to open as markdown and inspect or edit the file.':
    'Вы можете открыть файл как markdown и проверить или отредактировать его.',
  'Are you sure you want to archive all completed cards on this board?':
    'Вы уверены, что хотите архивировать все завершёённые карточки в этой доске?',

  // parser.ts
  Complete: 'Выполнено',
  Archive: 'Архивировать',
  'Invalid Kanban file: problems parsing frontmatter':
    'Неверный файл Kanban: не удаётся парсинг frontmatter',
  "I don't know how to interpret this line:": 'Я не знаю, как интерпретировать эту строку:',
  Untitled: 'Без имени', // auto-created column

  // settingHelpers.ts
  'Note: No template plugins are currently enabled.':
    'Примечание: В настоящее время ни один плагин шаблона не включен.',
  default: 'по умолчанию',
  'Search...': 'Найти...',

  // Settings.ts
  'New line trigger': 'Триггер новой строки',
  'Select whether Enter or Shift+Enter creates a new line. The opposite of what you choose will create and complete editing of cards and lists.':
    'Выберите, будет ли создаваться новая строка с помощью Enter или Shift+Enter. Противоположность тому, что вы выберете, позволит создать и завершить редактирование карточек и списков.',
  'Shift + Enter': 'Shift + Enter',
  Enter: 'Enter',
  'Prepend / append new cards': 'Положение новых карточек',
  'This setting controls whether new cards are added to the beginning or end of the list.':
    'Эта настройка управляет положением новых карточек, в начале или в конце списка.',
  Prepend: 'В начале',
  'Prepend (compact)': 'В начале (компактно)',
  Append: 'В конце',
  'These settings will take precedence over the default Kanban board settings.':
    'Эти настройки будут иметь приоритет над настройками доски Kanban по умолчанию.',
  'Set the default Kanban board settings. Settings can be overridden on a board-by-board basis.':
    'Установите настройки доски Kanban по умолчанию. Настройки можно переопределить для каждой доски.',
  'Note template': 'Шаблон заметки',
  'This template will be used when creating new notes from Kanban cards.':
    'Этот шаблон будет использоваться при создании новых заметок из карточек Kanban.',
  'No template': 'Нет шаблона',
  'Note folder': 'Директория заметок',
  'Notes created from Kanban cards will be placed in this folder. If blank, they will be placed in the default location for this vault.':
    'В эту папку будут помещены заметки, созданные из карточек Kanban. Если поле пустое, они будут помещены в папку по умолчанию для этого хранилища.',
  'Default folder': 'Директория по умолчанию',
  'List width': 'Ширина списка',
  'Board color': 'Цвет доски',
  'Linked list not found': 'Связанный список не найден',
  'Card history': 'История карточки',
  'Record when cards are created, edited, moved, checked and archived. The history is kept in the board file; cards get a block id (^id) when their history starts.':
    'Записывать, когда карточки создаются, редактируются, перемещаются, отмечаются и архивируются. История хранится в файле доски; при первой записи карточка получает идентификатор блока (^id).',
  History: 'История',
  'Created in list': 'Создана в списке',
  Edited: 'Отредактирована',
  Moved: 'Перемещена',
  'Moved from board': 'Перемещена из доски',
  'Marked as done': 'Отмечена выполненной',
  'Status changed': 'Статус изменён',
  'Marked as not done': 'Снята отметка о выполнении',
  'Archived from list': 'Отправлена в архив из списка',
  'Restored from archive to list': 'Возвращена из архива в список',
  since: 'с',
  'since an unknown time': 'с неизвестного времени',
  'No history has been recorded for this card yet.': 'Для этой карточки история пока не записана.',
  'From board': 'Из доски',
  'This list was changed elsewhere. Your changes were not saved.':
    'Список был изменён в другом месте. Ваши изменения не сохранены.',
  'This card was changed elsewhere. Your changes were not saved.':
    'Карточка была изменена в другом месте. Ваши изменения не сохранены.',
  'The board changed on disk, so the last change to it was not saved.':
    'Доска изменилась на диске, поэтому последнее изменение в ней не сохранено.',
  'Show cards from other boards': 'Показывать карточки из других досок',
  'Cards of the chosen lists appear in this list. They stay in their own board: moving them here moves them there.':
    'Карточки выбранных списков появятся в этом списке. Они остаются на своей доске: перемещение здесь перемещает их и там.',
  'No linked lists yet.': 'Связанных списков пока нет.',
  Board: 'Доска',
  List: 'Список',
  Remove: 'Удалить',
  'Cards of this board are marked with this color when other boards show them.':
    'Карточки этой доски помечаются этим цветом, когда их показывают другие доски.',
  'Enter a number to set the list width in pixels.':
    'Введите число, чтобы установить ширину списка в пикселях.',
  'Maximum number of archived cards': 'Максимальное количество архивированных карточек',
  "Archived cards can be viewed in markdown mode. This setting will begin removing old cards once the limit is reached. Setting this value to -1 will allow a board's archive to grow infinitely.":
    'Архивированные карточки можно просмотреть в режиме markdown. Эта настройка начнет удалять старые карточки после достижения лимита. Установка этого значения на -1 позволит архиву доски расти бесконечно.',
  'Display card checkbox': 'Показывать флажок карточки',
  'When toggled, a checkbox will be displayed with each card':
    'Когда включено, для каждой карточки будет показан флажок',
  'Reset to default': 'Сбросить настройки',
  'Date & Time': 'Дата и время',
  'Date syntax': 'Способ записи даты',
  'How card dates are written. Tags look like #26-10-14 or, with a time, #26-10-14-13-25-20. Dates written the other way stop being recognised; files are not changed. Tag dates do not link to daily notes.':
    'Как записываются даты карточек. Тег выглядит как #26-10-14 или, со временем, #26-10-14-13-25-20. Даты, записанные другим способом, перестают распознаваться; файлы не меняются. Даты-теги не связываются с ежедневными заметками.',
  '@{date} @@{time}': '@{дата} @@{время}',
  'Tag: #YY-MM-DD-HH-mm-ss': 'Тег: #ГГ-ММ-ДД-чч-мм-сс',
  'Show date tags as written': 'Показывать даты-теги как написаны',
  'Tag date syntax only. Shows the card date as its tag, such as #26-10-14-13-25-20, instead of using the display formats. It stays a tag, so CSS for tags applies to it.':
    'Только для дат-тегов. Дата карточки показывается своим тегом, например #26-10-14-13-25-20, без форматов отображения. Это остаётся тегом, поэтому к нему применяется CSS для тегов.',
  'Date trigger': 'Триггер даты',
  'When this is typed, it will trigger the date selector': 'Ввод активирует выбор даты',
  'Time trigger': 'Триггер времени',
  'When this is typed, it will trigger the time selector': 'Ввод активирует выбор времени',
  'Date format': 'Формат даты',
  'This format will be used when saving dates in markdown.':
    'Этот формат будет использован при сохранении дат в markdown.',
  'For more syntax, refer to': 'Полный синтаксис смотрите на',
  'format reference': 'справка по формату',
  'Your current syntax looks like this': 'Ваш текущий синтаксис выглядит так',
  'Time format': 'Формат времени',
  'Date display format': 'Формат показа даты',
  'This format will be used when displaying dates in Kanban cards.':
    'Этот формат будет использован при показе дат в Kanban-карточках.',
  'Show relative date': 'Показывать относительную дату',
  'Date position': 'Где показывать даты',
  "Where a card's date is shown: in the card text, in the card footer, or in both.":
    'Где показывается дата карточки: в тексте, в подвале карточки или и там, и там.',
  'In the card text': 'В тексте карточки',
  'In the card text and footer': 'В тексте и в подвале',
  'In the card footer': 'В подвале карточки',
  'Below the card text': 'Под текстом карточки',
  'Show tags below the card text': 'Показывать теги под текстом карточки',
  'When toggled, tags are shown below the card text instead of inside it.':
    'Когда включено, теги показываются под текстом карточки, а не внутри него.',
  'Show task data below the card text': 'Показывать данные задач под текстом карточки',
  'When toggled, task data (from the Tasks plugin) is shown below the card text instead of inside it.':
    'Когда включено, данные задач (из плагина Tasks) показываются под текстом карточки, а не внутри него.',
  'Hide card counts in list titles': 'Скрыть счётчики карточек в заголовках списка',
  'When toggled, card counts are hidden from the list title':
    'Когда включено, счётчики карточек скрыты в заголовках списка',
  'Link dates to daily notes': 'Связывать даты с ежедневными заметками',
  'When toggled, dates will link to daily notes. Eg. [[2021-04-26]]':
    'Когда включено, даты будут указывать на ежедневные заметки. Например, [[2021-04-26]]',
  'Add date and time to archived cards': 'Добавлять дату и время к архивированным карточкам',
  'When toggled, the current date and time will be added to the card title when it is archived. Eg. - [ ] 2021-05-14 10:00am My card title':
    'Когда включено, текущие дата и время будут добавлены к заголовку карточки, когда она заархивирована. Например, - [ ] 2021-05-14 10:00am Мой заголовок карточки',
  'Add archive date/time after card title':
    'Добавлять дату/время архивирования после заголовка карточки',
  'When toggled, the archived date/time will be added after the card title, e.g.- [ ] My card title 2021-05-14 10:00am. By default, it is inserted before the title.':
    'Когда включено, дата и время архивирования будет добавлено после заголовка карточки, например, - [ ] Мой заголовок карточки 2021-05-14 10:00am. По умолчанию добавление производится перед заголовком.',
  'Archive date/time separator': 'Разделитель даты/времени архивирования',
  'This will be used to separate the archived date/time from the title':
    'Будет использоваться для отделения даты/времени архивирования от заголовка',
  'Archive date/time format': 'Формат даты/времени архивирования',
  'Tag colors': 'Показывать цвета меток',
  'Linked Page Metadata': 'Метаданные связанных страниц',
  'Display metadata for the first note linked within a card. Specify which metadata keys to display below. An optional label can be provided, and labels can be hidden altogether.':
    'Отображение метаданных для первой заметки, связанной с карточкой. Ниже укажите, какие ключи метаданных отображать. Можно указать дополнительную метку, либо скрыть метки полностью.',
  'Board Header Buttons': 'Кнопки заголовка доски',
  'Calendar: first day of week': 'Календарь: первый день недели',
  'Override which day is used as the start of the week':
    'Укажите, какой день должен использоваться как начало недели',
  Sunday: 'Воскресенье',
  Monday: 'Понедельник',
  Tuesday: 'Вторник',
  Wednesday: 'Среда',
  Thursday: 'Четверг',
  Friday: 'Пятница',
  Saturday: 'Суббота',
  'Background color': 'Цвет фона',
  Tag: 'Метка',
  'Text color': 'Цвет текста',
  'Date is': 'Дата',
  Today: 'Сегодня',
  'After now': 'После текущего момента',
  'Before now': 'До текущего момента',
  'Between now and': 'Между сейчас и',
  'Display date colors': 'Показывать цвета даты',
  'Set colors for dates displayed in cards based on the rules below.':
    'Установить цвета для даты, отображаемой под карточкой, базируясь на правилах ниже',
  'Add date color': 'Добавить цвет даты',

  // MetadataSettings.tsx
  'Metadata key': 'Ключ метаданных',
  'Display label': 'Показать ярылк',
  'Hide label': 'Спрятать ярлык',
  'Drag to rearrange': 'Потяните, чтобы переупорядочить',
  Delete: 'Удалить',
  'Add key': 'Добавить ключ',
  'Field contains markdown': 'Поле содержит markdown',

  // TagColorSettings.tsx
  'Highlight card': 'Подсвечивать карточку',
  'Add tag': 'Добавить метку',
  'Mark as': 'Пометить как',
  'Set colors for tags displayed in cards. Highlight card colors the whole card and adds the tag to the card menu.':
    'Цвета меток на карточках. «Подсвечивать карточку» окрашивает всю карточку и добавляет метку в меню карточки.',
  'Add tag color': 'Добавить цвет метки',

  // components/Item/Item.tsx
  'More options': 'Больше настроек',
  Cancel: 'Отмена',

  // components/Item/ItemContent.tsx
  today: 'сегодня',
  yesterday: 'вчера',
  tomorrow: 'завтра',
  'Change date': 'Изменить дату',
  Date: 'Дата',
  'Change time': 'Изменить время',

  // components/Item/ItemForm.tsx
  'Card title...': 'Заголовок карточки...',
  'Add card': 'Добавить карточку',
  'Add a card': 'Добавить карточку',

  // components/Item/ItemMenu.ts
  'Edit card': 'Редактировать карточку',
  'New note from card': 'Новая заметка из карточки',
  'Archive card': 'Архивировать карточку',
  'Delete card': 'Удалить карточку',
  'Edit date': 'Редактировать дату',
  'Add date': 'Добавить дату',
  'Remove date': 'Удалить дату',
  'Edit time': 'Редактировать время',
  'Add time': 'Добавить время',
  'Remove time': 'Удалить время',
  'Duplicate card': 'Дублировать карточку',
  'Move to list': 'Переместить в список',
  'Card size': 'Размер карточки',
  'Card sizes': 'Размеры карточек',
  'Read tags such as #size/M as card sizes: XS, S, M, L or XL. A card shows its size in the footer, and each list shows the total of its sizes.':
    'Читать теги вида #size/M как размер карточки: XS, S, M, L или XL. Карточка показывает размер в подвале, а список — сумму размеров своих карточек.',
  'Size tag': 'Тег размера',
  'The word of size tags: with "size", a card of size M has the tag #size/M. Changing it does not change your files.':
    'Слово в тегах размера: со словом «size» у карточки размера M тег #size/M. Смена слова не меняет ваши файлы.',
  'Size weights': 'Вес размеров',
  'What each size counts for in list totals.': 'Сколько весит каждый размер в сумме списка.',
  Size: 'Размер',
  'Set size': 'Задать размер',
  'Remove size': 'Убрать размер',
  'Total size': 'Сумма размеров',
  'Mark as done': 'Отметить выполненной',
  'Mark as not done': 'Снять отметку о выполнении',
  'Move to next list': 'В следующий список',
  'Open note': 'Открыть заметку',
  'Add or change date': 'Добавить или изменить дату',
  'Open or create note': 'Открыть или создать заметку',
  'Quick actions': 'Быстрые действия',
  'Buttons shown on a card under the mouse pointer, up to 5. The card menu is always the last button. Phones and tablets keep only the menu button.':
    'Кнопки на карточке под указателем мыши, не больше 5. Последняя кнопка всегда открывает меню карточки. На телефонах и планшетах остаётся только кнопка меню.',
  'Split card': 'Разделить карточку',
  'Copy link to card': 'Скопировать ссылку на карточку',
  'Insert card before': 'Вставить карточку до',
  'Insert card after': 'Вставить карточку после',
  'Add label': 'Добавить ярлык',
  'Move to top': 'Переместить вверх',
  'Move to bottom': 'Переместить вниз',
  'Move to board': 'Переместить на доску',
  'Cannot move cards with shared history. Fix duplicate block IDs on the source board first.':
    'Не удалось перенести карточки с общей историей. Сначала исправьте повторяющиеся ID блоков на исходной доске.',
  'Transfer interrupted. Check both boards before retrying.':
    'Перенос прерван. Перед повторной попыткой проверьте обе доски.',
  'Could not move the card: the list was not found in the other board':
    'Не удалось переместить карточку: в другой доске не найден список',

  // components/Lane/LaneForm.tsx
  'Enter list title...': 'Введите заголовок списка...',
  'Mark cards in this list as complete': 'Отметить карточки в этом списке как завершённые',
  'Add list': 'Добавить список',
  'Add a list': 'Добавить список',

  // components/Lane/LaneHeader.tsx
  'Move list': 'Переместить список',
  Close: 'Закрыть',

  // components/Lane/LaneMenu.tsx
  'Are you sure you want to delete this list and all its cards?':
    'Вы уверены, что хотите удалить этот список и все его карточки?',
  'Yes, delete list': 'Да, удалить список',
  'Are you sure you want to archive this list and all its cards?':
    'Вы уверены, что хотите архивировать этот список и все его карточки?',
  'Yes, archive list': 'Да, архивировать список',
  'Are you sure you want to archive all cards in this list?':
    'Вы уверены, что хотите архивировать все карточки в этом списке?',
  'Yes, archive cards': 'Да, архивировать карточки',
  'Edit list': 'Редактировать список',
  'Add description': 'Добавить описание',
  'Edit description': 'Изменить описание',
  'Description (optional)': 'Описание (необязательно)',
  'Archive cards': 'Архивировать карточки',
  'Archive list': 'Архивировать список',
  'Delete list': 'Удалить список',
  'Insert list before': 'Вставить список до',
  'Insert list after': 'Вставить список после',
  'Sort by card text': 'Сортировать по тексту карточки',
  'Sort by date': 'Сортировать по дате',

  // components/helpers/renderMarkdown.ts
  'Unable to find': 'Невозможно найти',
  'Open in default app': 'Открыть в приложении по умолчанию',

  // components/Editor/MarkdownEditor.tsx
  Submit: 'Сохранить',

  // plugin/migration.ts
  'Convert board from the Kanban plugin': 'Конвертировать доску из плагина Kanban',
  'Convert all boards from the Kanban plugin': 'Конвертировать все доски из плагина Kanban',
  'Import settings from the Kanban plugin': 'Импортировать настройки из плагина Kanban',
  'Boards from the Kanban plugin found:': 'Найдено досок плагина Kanban:',
  'They will be converted to Kanban Starlane boards. The original Kanban plugin will no longer open them.':
    'Они будут конвертированы в доски Kanban Starlane. Оригинальный плагин Kanban больше не будет их открывать.',
  Convert: 'Конвертировать',
  'Boards converted:': 'Конвертировано досок:',
  'No boards from the Kanban plugin found.': 'Доски плагина Kanban не найдены.',
  'Settings imported from the Kanban plugin.': 'Настройки импортированы из плагина Kanban.',
  'Kanban plugin settings not found.': 'Настройки плагина Kanban не найдены.',

  // FilterBar.tsx
  Filter: 'Фильтр',
  'Filter cards by tag': 'Фильтр карточек по тегу',
  'Filter by tag...': 'Фильтр по тегу...',
  'Filter by board...': 'Фильтр по доске...',
  'Clear filter': 'Сбросить фильтр',
  'Card relations': 'Связи карточек',
  'Show relations between cards: a blocked card is marked in its header, and the footer shows how many relations a card has. Turning it off does not change your files.':
    'Показывать связи между карточками: у заблокированной карточки появляется метка в шапке, а в подвале — число её связей. Отключение не меняет ваши файлы.',
  Relations: 'Связи',
  'Add relation': 'Добавить связь',
  'Remove relation': 'Удалить связь',
  Blocked: 'Заблокирована',
  Blocks: 'Блокирует',
  'Blocked by': 'Заблокирована',
  'Relates to': 'Связана с',
  Duplicates: 'Дублирует',
  'Duplicated by': 'Дублируется',
  Causes: 'Вызывает',
  'Caused by': 'Вызвана',
  'Depends on': 'Зависит от',
  'Required for': 'Нужна для',
  'in archive': 'в архиве',
  'Choose a card': 'Выберите карточку',
  'No other cards on this board': 'На этой доске нет других карточек',
  'The card is not shown on the board right now': 'Сейчас эта карточка не показана на доске',
  'The relations of this board cannot be read. Fix the relations block in the file.':
    'Не удаётся прочитать связи этой доски. Исправьте блок связей в файле.',
  'This board': 'Эта доска',
  Epics: 'Эпики',
  "Group cards into epics: a card of an epic shows the epic's name in its header, and the epic card shows the progress of its cards. Turning it off does not change your files.":
    'Объединять карточки в эпики: карточка эпика показывает название эпика в шапке, а сама карточка-эпик — прогресс своих карточек. Выключение не меняет ваши файлы.',
  Epic: 'Эпик',
  'Make epic': 'Сделать эпиком',
  'Remove epic': 'Убрать эпик',
  'Add to epic': 'Добавить в эпик',
  'Add cards to epic': 'Добавить карточки в эпик',
  'Remove from epic': 'Убрать из эпика',
  'Move to another epic': 'Перенести в другой эпик',
  'Choose an epic': 'Выберите эпик',
  'No other epics on this board': 'На этой доске нет других эпиков',
  'Cards done': 'Готово карточек',
  'Weight done': 'Готово по весу',
  'Epic colour': 'Цвет эпика',
  Blue: 'Синий',
  Green: 'Зелёный',
  Orange: 'Оранжевый',
  Purple: 'Фиолетовый',
  Red: 'Красный',
  Cyan: 'Бирюзовый',
  Yellow: 'Жёлтый',
  Pink: 'Розовый',
  'The epics of this board cannot be read. Fix the epics block in the file.':
    'Эпики этой доски не читаются. Исправьте блок эпиков в файле.',
};

export default lang;
