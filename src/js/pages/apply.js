import { ItemService } from '../api/ItemService.js';
import {
    APPLICATION_FIELDS,
    validateApplication,
    submitApplication
} from '../core/applicationValidation.js';

function setText(id, value)
{
    const element = document.getElementById(id);

    if (element)
    {
        element.textContent = String(value ?? '');
    }
}

function renderJob(job)
{
    setText('apply-hero-title', job.title);
    setText(
        'apply-hero-meta',
        [job.company, job.workMode, job.employmentType].filter(Boolean).join(' · ')
    );
    setText('summary-title', job.title);
    setText(
        'apply-summary-meta',
        [job.company, job.workMode, job.employmentType].filter(Boolean).join(' · ')
    );
    setText('apply-summary-company', job.company);
    setText('apply-summary-type', job.employmentType);
    setText('apply-summary-location', job.location);
    setText('apply-summary-pay', job.salaryLabel);

    const link = document.getElementById('apply-view-role');

    if (link)
    {
        link.href = './job-details.html?id=' + encodeURIComponent(job.id);
    }

    const tags = document.getElementById('apply-summary-tags');

    if (tags)
    {
        const fragment = document.createDocumentFragment();

        for (const tag of Array.isArray(job.tags) ? job.tags.slice(0, 3) : [])
        {
            const item = document.createElement('li');
            item.textContent = String(tag);
            fragment.append(item);
        }

        tags.replaceChildren(fragment);
    }

    document.title = 'Apply for ' + job.title + ' — JOBLY';

    const description = document.querySelector('meta[name="description"]');

    if (description)
    {
        description.setAttribute(
            'content',
            'Apply for ' + job.title + ' at ' + job.company + '.'
        );
    }
}

export async function initializeApplyPage({
    jobService = new ItemService('jobs'),
    applicationService = new ItemService('applications')
} = {})
{
    const form = document.getElementById('application-form');
    const submitButton = document.getElementById('application-submit');
    const roleStatus = document.getElementById('apply-role-status');
    const status = document.getElementById('application-status');
    const success = document.getElementById('application-success');

    if (!form || !submitButton || !roleStatus || !status || !success)
    {
        return;
    }

    const fields = Object.fromEntries(
        APPLICATION_FIELDS.map(name => [name, form.elements.namedItem(name)])
    );

    if (Object.values(fields).some(field => !field))
    {
        status.textContent = 'Application fields are unavailable.';
        return;
    }

    function formValues()
    {
        return Object.fromEntries(
            APPLICATION_FIELDS.map(name => [name, fields[name].value])
        );
    }

    function showFieldError(name, message = '')
    {
        const field = fields[name];
        const error = document.getElementById(name + '-error');

        if (error)
        {
            error.textContent = message;
        }

        if (message)
        {
            field.setAttribute('aria-invalid', 'true');
        }
        else
        {
            field.removeAttribute('aria-invalid');
        }
    }

    for (const name of APPLICATION_FIELDS)
    {
        fields[name].addEventListener('blur', () =>
        {
            const { errors } = validateApplication(formValues());
            showFieldError(name, errors[name]);
        });

        fields[name].addEventListener('input', () =>
        {
            if (fields[name].getAttribute('aria-invalid') === 'true')
            {
                const { errors } = validateApplication(formValues());
                showFieldError(name, errors[name]);
            }
        });
    }

    const rawId = new URLSearchParams(window.location.search).get('jobId');
    const jobId = rawId === null ? 1 : Number(rawId);
    let job = null;
    let isSubmitting = false;
    let isSubmitted = false;

    submitButton.disabled = true;
    roleStatus.hidden = false;
    roleStatus.textContent = 'Loading role…';

    if (!Number.isSafeInteger(jobId) || jobId < 1)
    {
        roleStatus.textContent = 'Invalid job ID. Open a role from the Jobs page.';
        status.textContent = 'Application is unavailable for this role.';
        return;
    }

    try
    {
        const response = await jobService.getById(jobId);

        if (!response || Number(response.id) !== jobId)
        {
            throw new Error('The API returned an unexpected job.');
        }

        job = response;
        renderJob(job);
        roleStatus.hidden = true;
        roleStatus.textContent = '';
        status.textContent = '';
        submitButton.disabled = false;
    }
    catch (error)
    {
        roleStatus.textContent = error.response?.status === 404
            ? 'This job was not found.'
            : 'Role could not be loaded. Check that the API is running on port 5174.';
        status.textContent = 'Application is unavailable until the role loads.';
        return;
    }

    form.addEventListener('submit', async event =>
    {
        event.preventDefault();

        if (!job || isSubmitting || isSubmitted)
        {
            return;
        }

        const input = formValues();
        const checked = validateApplication(input);

        for (const name of APPLICATION_FIELDS)
        {
            showFieldError(name, checked.errors[name]);
        }

        if (!checked.valid)
        {
            status.textContent = 'Correct the highlighted fields before submitting.';
            const firstInvalid = APPLICATION_FIELDS.find(name => checked.errors[name]);
            fields[firstInvalid].focus();
            return;
        }

        status.textContent = 'Sending application…';
        submitButton.disabled = true;
        submitButton.textContent = 'Sending…';
        form.setAttribute('aria-busy', 'true');
        isSubmitting = true;

        try
        {
            const saved = await submitApplication(applicationService, jobId, input);
            isSubmitted = true;
            form.hidden = true;
            success.hidden = false;
            success.textContent = 'Application submitted for ' + job.title
                + (saved?.id ? '. Reference #' + saved.id + '.' : '.');
            status.textContent = '';
        }
        catch (error)
        {
            const rejected = [400, 422].includes(error.response?.status);
            status.textContent = rejected
                ? 'The server rejected the application. Check your details and try again.'
                : 'Application could not be sent. Check the API connection and try again.';
        }
        finally
        {
            isSubmitting = false;
            form.removeAttribute('aria-busy');

            if (!isSubmitted)
            {
                submitButton.disabled = false;
                submitButton.textContent = 'Send application';
            }
        }
    });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined')
{
    void initializeApplyPage();
}
