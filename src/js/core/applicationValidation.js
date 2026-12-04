// Browser-side checks for the demonstration Apply form.
// Real production APIs must repeat validation on the server.
export const APPLICATION_FIELDS = [
    'firstName', 'lastName', 'email', 'portfolio', 'message'
];

function cleaned(value)
{
    return String(value ?? '').trim();
}

function isHttpUrl(value)
{
    try
    {
        const url = new URL(value);
        return (url.protocol === 'https:' || url.protocol === 'http:')
            && url.hostname.length > 0;
    }
    catch
    {
        return false;
    }
}

export function validateApplication(input)
{
    const values = {};

    for (const field of APPLICATION_FIELDS)
    {
        values[field] = cleaned(input?.[field]);
    }

    const errors = {};

    for (const [name, label] of [
        ['firstName', 'First name'],
        ['lastName', 'Last name']
    ])
    {
        if (values[name].length < 2)
        {
            errors[name] = label + ' must contain at least 2 characters.';
        }
        else if (values[name].length > 80)
        {
            errors[name] = label + ' must not exceed 80 characters.';
        }
    }

    if (!values.email)
    {
        errors.email = 'Email address is required.';
    }
    else if (values.email.length > 254
        || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
    {
        errors.email = 'Enter a valid email address.';
    }

    if (values.portfolio && (values.portfolio.length > 2048
        || !isHttpUrl(values.portfolio)))
    {
        errors.portfolio = 'Enter a valid http:// or https:// portfolio URL.';
    }

    if (values.message.length < 20)
    {
        errors.message = 'Write at least 20 characters about your application.';
    }
    else if (values.message.length > 2000)
    {
        errors.message = 'Your message must not exceed 2000 characters.';
    }

    return {
        valid: Object.keys(errors).length === 0,
        values,
        errors
    };
}

export function buildApplicationPayload(jobId, input, submittedAt = new Date())
{
    const id = Number(jobId);

    if (!Number.isSafeInteger(id) || id < 1)
    {
        throw new RangeError('A valid numeric job ID is required.');
    }

    const checked = validateApplication(input);

    if (!checked.valid)
    {
        throw new RangeError('The application fields are invalid.');
    }

    const timestamp = submittedAt.toISOString();
    const { firstName, lastName, email, portfolio, message } = checked.values;

    return {
        jobId: id,
        firstName,
        lastName,
        name: firstName + ' ' + lastName,
        email,
        portfolio,
        cvUrl: portfolio,
        message,
        status: 'submitted',
        date: timestamp.slice(0, 10),
        submittedAt: timestamp
    };
}

export async function submitApplication(service, jobId, input, submittedAt = new Date())
{
    const payload = buildApplicationPayload(jobId, input, submittedAt);
    return service.create(payload);
}
