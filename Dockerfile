FROM php:8.3-apache@sha256:358bdcd2649e07dd0a5f77e0e2790d55665685c313c138e9d3e9cd8183e3ebdc

ENV TA_STORAGE_DRIVER=s3

RUN apt-get update \
    && apt-get install -y --no-install-recommends libcurl4-openssl-dev libxml2-dev unzip \
    && docker-php-ext-install pdo_mysql fileinfo curl xml simplexml \
    && a2enmod headers rewrite \
    && rm -rf /var/lib/apt/lists/*

RUN printf '%s\n' 'upload_max_filesize=4M' 'post_max_size=5M' \
    > /usr/local/etc/php/conf.d/tournament-arena-uploads.ini

COPY --from=composer:2@sha256:e9b7acaf51666397cca0df2e570b7e1bf01a3bb8154737244025b6e215baaa0e /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html

COPY backend/composer.json backend/composer.lock /tmp/
RUN cd /tmp \
    && composer install --no-dev --prefer-dist --no-interaction --no-progress --optimize-autoloader \
    && mkdir -p /var/www/html/backend \
    && cp -a /tmp/vendor /var/www/html/backend/vendor

COPY . /var/www/html

RUN printf '%s\n' \
        '<Directory /var/www/html>' \
        '    Options FollowSymLinks' \
        '    AllowOverride All' \
        '    Require all granted' \
        '</Directory>' \
        > /etc/apache2/conf-available/tournament-arena.conf \
    && a2enconf tournament-arena \
    && mkdir -p /var/www/html/uploads/logos /var/www/html/uploads/players \
    && chown -R root:root /var/www/html \
    && chmod -R a-w /var/www/html \
    && chown -R www-data:www-data /var/www/html/uploads \
    && chmod -R 775 /var/www/html/uploads

EXPOSE 80
CMD ["apache2-foreground"]
